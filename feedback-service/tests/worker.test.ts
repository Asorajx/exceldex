import { beforeAll, describe, expect, it } from 'vitest';
import { handle, toIssue } from '../src/index.ts';
import type { Env } from '../src/index.ts';

/* GitHub and Turnstile are faked, so these tests make no network requests. */

const ORIGIN = 'https://feedback.example.test';
const ID = '12345678-1234-1234-1234-123456789abc';

let privateKey: string;

/* A throwaway signing key, made fresh for each run and never written to disk. */
beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
  );
  const bytes = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  privateKey = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...bytes))}\n-----END PRIVATE KEY-----`;
});

const allow = { limit: async () => ({ success: true }) };
const block = { limit: async () => ({ success: false }) };

function settings(overrides: Partial<Env> = {}): Env {
  return {
    GITHUB_APP_ID: 'app-id',
    GITHUB_INSTALLATION_ID: '42',
    GITHUB_APP_PRIVATE_KEY: privateKey,
    GITHUB_OWNER: 'owner',
    GITHUB_REPO: 'inbox',
    TURNSTILE_SECRET: 'turnstile-secret',
    VISITOR_LIMIT: allow,
    TOTAL_LIMIT: allow,
    ...overrides
  };
}

const valid = { type: 'feedback', message: 'A long enough message', id: ID, token: 'token' };

function submit(body: unknown = valid, headers: Record<string, string> = {}, method = 'POST') {
  return new Request(`${ORIGIN}/submit`, {
    method,
    headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
  });
}

/* Records every outgoing call and answers it. */
function fakeServices(options: { turnstile?: object; repositories?: object[]; issueStatus?: number | 'timeout' } = {}) {
  const calls: { url: string; body: Record<string, unknown>; headers: Headers }[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: JSON.parse(String(init?.body)), headers: new Headers(init?.headers) });

    if (url.includes('siteverify')) {
      return Response.json(
        options.turnstile ?? { success: true, hostname: 'feedback.example.test', action: 'feedback' }
      );
    }
    if (url.endsWith('/access_tokens')) {
      return Response.json(
        { token: 'pass', repositories: options.repositories ?? [{ private: true }] },
        { status: 201 }
      );
    }
    if (options.issueStatus === 'timeout') throw new DOMException('timed out', 'TimeoutError');
    return Response.json({ message: 'detail from GitHub' }, { status: options.issueStatus ?? 201 });
  }) as typeof fetch;

  return { calls, fetcher, issues: () => calls.filter((c) => c.url.endsWith('/issues')) };
}

describe('refused requests', () => {
  const cases: [string, Request, number][] = [
    ['another path', new Request(`${ORIGIN}/other`), 404],
    ['another method', submit(valid, {}, 'GET'), 405],
    ['another origin', submit(valid, { Origin: 'https://elsewhere.test' }), 403],
    ['another content type', submit(valid, { 'Content-Type': 'text/plain' }), 415],
    ['an oversized body', submit('x'.repeat(20_000)), 413],
    ['text that is not JSON', submit('hello'), 400],
    ['an extra field', submit({ ...valid, extra: 1 }), 400],
    ['a missing field', submit({ type: 'feedback', message: valid.message, id: ID }), 400],
    ['an unknown type', submit({ ...valid, type: 'other' }), 400],
    ['a short message', submit({ ...valid, message: '   short   ' }), 400],
    ['a long message', submit({ ...valid, message: 'x'.repeat(2001) }), 400],
    ['a malformed ID', submit({ ...valid, id: 'abc' }), 400],
    ['an empty token', submit({ ...valid, token: '' }), 400]
  ];

  it.each(cases)('refuses %s without calling anything', async (_name, request, status) => {
    const services = fakeServices();
    const response = await handle(request, settings(), services.fetcher);
    expect(response.status).toBe(status);
    expect(services.calls).toHaveLength(0);
  });

  it('refuses everything while a setting is missing', async () => {
    const services = fakeServices();
    const response = await handle(submit(), settings({ TURNSTILE_SECRET: '' }), services.fetcher);
    expect(response.status).toBe(503);
    expect(services.calls).toHaveLength(0);
  });

  it('stops a visitor who is over the limit before checking Turnstile', async () => {
    const services = fakeServices();
    const response = await handle(submit(), settings({ VISITOR_LIMIT: block }), services.fetcher);
    expect(response.status).toBe(429);
    expect(services.calls).toHaveLength(0);
  });

  it('creates no issue once the shared limit is reached', async () => {
    const services = fakeServices();
    const response = await handle(submit(), settings({ TOTAL_LIMIT: block }), services.fetcher);
    expect(response.status).toBe(429);
    expect(services.issues()).toHaveLength(0);
  });

  it.each([
    ['a failed check', { success: false }],
    ['another website', { success: true, hostname: 'elsewhere.test', action: 'feedback' }],
    ['another action', { success: true, hostname: 'feedback.example.test', action: 'login' }],
    ['no action', { success: true, hostname: 'feedback.example.test' }]
  ])('refuses a Turnstile token with %s, without using the shared limit', async (_name, turnstile) => {
    const services = fakeServices({ turnstile });
    let counted = 0;
    const counter = { limit: async () => ({ success: ++counted > 0 }) };
    const response = await handle(submit(), settings({ TOTAL_LIMIT: counter }), services.fetcher);
    expect(response.status).toBe(403);
    expect(counted).toBe(0);
    expect(services.issues()).toHaveLength(0);
  });

  it('refuses when Turnstile cannot be reached', async () => {
    const offline = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    expect((await handle(submit(), settings(), offline)).status).toBe(502);
  });
});

describe('sending', () => {
  it('creates one issue, using a pass limited to issues in one repository', async () => {
    const services = fakeServices();
    const response = await handle(submit(), settings(), services.fetcher);

    expect(response.status).toBe(201);
    expect(services.issues()).toHaveLength(1);
    expect(services.issues()[0].url).toBe('https://api.github.com/repos/owner/inbox/issues');
    const access = services.calls.find((c) => c.url.endsWith('/access_tokens'))!;
    expect(access.body).toEqual({ repositories: ['inbox'], permissions: { issues: 'write' } });
    expect(access.headers.get('Authorization')).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it('does not send the visitor IP address to Turnstile or GitHub', async () => {
    const services = fakeServices();
    await handle(submit(valid, { 'CF-Connecting-IP': '203.0.113.9' }), settings(), services.fetcher);
    expect(JSON.stringify(services.calls.map((c) => c.body))).not.toContain('203.0.113.9');
  });

  it.each([
    ['a public repository', [{ private: false }]],
    ['more than one repository', [{ private: true }, { private: true }]]
  ])('creates no issue for %s', async (_name, repositories) => {
    const services = fakeServices({ repositories });
    expect((await handle(submit(), settings(), services.fetcher)).status).toBe(502);
    expect(services.issues()).toHaveLength(0);
  });

  it.each([
    [422, 502],
    [503, 504],
    ['timeout' as const, 504]
  ])('answers GitHub result %s with %i and no detail', async (issueStatus, expected) => {
    const services = fakeServices({ issueStatus });
    const response = await handle(submit(), settings(), services.fetcher);
    expect(response.status).toBe(expected);
    expect(await response.text()).toBe('');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('issue text', () => {
  it('keeps mentions, HTML and backticks inside a code block', () => {
    const message = '@someone <img src=x>\n````\n# not a heading';
    const { title, body } = toIssue({ type: 'tip', message, id: ID, token: 't' });

    expect(title).toBe('New tip 12345678');
    expect(body).toBe(`\`\`\`\`\`text\n${message}\n\`\`\`\`\`\n\nID: ${ID}`);
  });
});

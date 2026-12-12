import { createIssue } from './github.ts';
import type { GitHubSettings } from './github.ts';

/* =========================
   Settings
   ========================= */

interface Limiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env extends GitHubSettings {
  TURNSTILE_SECRET: string;
  VISITOR_LIMIT: Limiter;
  TOTAL_LIMIT: Limiter;
}

const REQUIRED = [
  'GITHUB_APP_ID',
  'GITHUB_INSTALLATION_ID',
  'GITHUB_APP_PRIVATE_KEY',
  'GITHUB_OWNER',
  'GITHUB_REPO',
  'TURNSTILE_SECRET',
  'VISITOR_LIMIT',
  'TOTAL_LIMIT'
] as const;

const MAX_BYTES = 16 * 1024;
const TITLES = { feedback: 'Feedback', tip: 'New tip' } as const;

interface Submission {
  type: keyof typeof TITLES;
  message: string;
  id: string;
  token: string;
}


/* =========================
   Responses
   ========================= */

/* The static page gets its headers from public/_headers. These are for everything the code returns. */
/* No CORS headers are sent, so other websites cannot use the endpoint from a visitor's browser. */
const HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff'
};

/* The status code is the whole answer: 201 sent, 504 may have been sent, anything else not sent. */
const reply = (status: number) => new Response(null, { status, headers: HEADERS });


/* =========================
   Validation
   ========================= */

/* Reads the body, giving up as soon as it is too large. */
async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

/* Returns the submission only if it has exactly the expected fields. */
export function parseSubmission(text: string): Submission | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  if (Object.keys(data).sort().join() !== 'id,message,token,type') return null;

  const { type, message, id, token } = data as Record<string, unknown>;
  if (type !== 'feedback' && type !== 'tip') return null;
  if (typeof message !== 'string' || typeof id !== 'string' || typeof token !== 'string') return null;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return null;
  if (token.length === 0 || token.length > 2048) return null;

  /* Removes control characters, keeping new lines and tabs. */
  const clean = message
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .trim();
  if (clean.length < 10 || clean.length > 2000) return null;

  return { type, message: clean, id, token };
}

/* Puts the message in a code block, so mentions, links, images and HTML stay plain text. */
export function toIssue({ type, message, id }: Submission) {
  /* The fence must be longer than any run of backticks inside the message. */
  const longest = Math.max(2, ...(message.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  return {
    title: `${TITLES[type]} ${id.slice(0, 8)}`,
    body: `${fence}text\n${message}\n${fence}\n\nID: ${id}`
  };
}

async function passesTurnstile(token: string, secret: string, hostname: string, fetcher: typeof fetch) {
  /* The visitor's IP address is left out on purpose. */
  const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, response: token }),
    signal: AbortSignal.timeout(8000)
  });
  const result = (await response.json()) as { success?: boolean; hostname?: string; action?: string };
  return result.success === true && result.hostname === hostname && result.action === 'feedback';
}


/* =========================
   Request Handling
   ========================= */

/* Cheap checks come first. Anything unexpected ends in a refusal. */
export async function handle(request: Request, env: Env, fetcher: typeof fetch): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== '/submit') return reply(404);
  if (request.method !== 'POST') return reply(405);
  if (request.headers.get('Origin') !== url.origin) return reply(403);
  if (request.headers.get('Content-Type') !== 'application/json') return reply(415);
  if (REQUIRED.some((name) => !env[name])) return reply(503);

  try {
    const text = await readBody(request);
    if (text === null) return reply(413);
    const submission = parseSubmission(text);
    if (!submission) return reply(400);

    /* The IP address is only used to count attempts, and is not stored by this code. */
    const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.VISITOR_LIMIT.limit({ key: visitor })).success) return reply(429);
    if (!(await passesTurnstile(submission.token, env.TURNSTILE_SECRET, url.hostname, fetcher))) return reply(403);

    /* Counted after Turnstile, so failed attempts cannot use up everyone's allowance. */
    if (!(await env.TOTAL_LIMIT.limit({ key: 'all' })).success) return reply(429);

    const outcome = await createIssue(env, toIssue(submission), fetcher);
    return reply(outcome === 'sent' ? 201 : outcome === 'unknown' ? 504 : 502);
  } catch {
    return reply(502);
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env, fetch)
};

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');
const code = ['src', 'public'].flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => /\.(ts|js)$/.test(name))
    .map((name) => join(dir, name))
);

describe('privacy and security settings', () => {
  it('logs nothing and stores nothing in the browser', () => {
    for (const file of code) {
      expect(read(file), `${file} logs`).not.toMatch(/console\./);
      expect(read(file), `${file} stores data`).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
    }
  });

  it('keeps logs, traces, previews and usage reporting off', () => {
    const config = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
    expect(config.observability.enabled).toBe(false);
    expect(config.observability.logs).toEqual({ enabled: false, invocation_logs: false });
    expect(config.observability.traces.enabled).toBe(false);
    expect(config.preview_urls).toBe(false);
    expect(config.send_metrics).toBe(false);
  });

  it('loads nothing from another website until Submit', () => {
    expect(read('public/index.html')).not.toMatch(/(\ssrc=|<link[^>]+href=)["']https?:/i);
    expect(read('public/style.css')).not.toMatch(/url\(\s*['"]?(https?:)?\/\/|@import/);
  });

  it('sends the security headers with the page', () => {
    const headers = read('public/_headers');
    for (const rule of ["default-src 'none'", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"]) {
      expect(headers).toContain(rule);
    }
    expect(headers).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(headers).toContain('Referrer-Policy: same-origin');
    expect(headers).toContain('Strict-Transport-Security:');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
  });
});

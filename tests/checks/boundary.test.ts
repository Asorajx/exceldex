import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* The website and the feedback service share a repository, but nothing may cross between them. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

const read = (path: string) => readFileSync(path, 'utf8');

describe('boundary: the website is built without the feedback service', () => {
  it('has no code that reaches into the service or loads Turnstile', () => {
    for (const file of [...filesUnder('src'), 'index.html', 'vite.config.ts']) {
      expect(read(file), `${file} refers to the service`).not.toMatch(/feedback-service|turnstile/i);
    }
  });

  it('shares no packages with the service', () => {
    const site = JSON.parse(read('package.json'));
    expect(site.workspaces).toBeUndefined();
    expect({ ...site.dependencies, ...site.devDependencies }).not.toHaveProperty('wrangler');
  });

  it('publishes with no secrets', () => {
    expect(read('.github/workflows/ci-cd.yml')).not.toMatch(/secrets\.|wrangler|feedback-service\/(?!\*\*)/);
  });
});

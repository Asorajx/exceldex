import { defineConfig } from 'vitest/config';

/* Without this file, Vitest would pick up the website's config in the folder above. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
});

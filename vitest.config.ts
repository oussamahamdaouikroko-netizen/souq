import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Vitest runs the real Hono app on top of the node:sqlite D1 adapter.
 * Vite 6 does not know the `node:sqlite` builtin, so it is aliased to a shim
 * that loads the builtin through createRequire.
 */
export default defineConfig({
  resolve: {
    alias: {
      'node:sqlite': fileURLToPath(new URL('./tests/sqlite-shim.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});

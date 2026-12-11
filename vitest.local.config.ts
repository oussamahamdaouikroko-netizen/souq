import { defineConfig } from 'vitest/config';

/**
 * Browser-like integration suite for the GitHub Pages build: the app runs
 * entirely against the in-browser local layer (IndexedDB + localStorage),
 * with no API server and no network access.
 */
export default defineConfig({
  // Reproduce the GitHub Pages project-site subpath.
  base: '/souq/',
  test: {
    include: ['tests/web.local-ui.e2e.tsx'],
    environment: 'jsdom',
    env: { VITE_LOCAL_MODE: '1' },
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});

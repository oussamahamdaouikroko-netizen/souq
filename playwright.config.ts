import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end configuration.
 *
 *   npx playwright install chromium   # once, needs browser download access
 *   npm run test:e2e
 *
 * The web server runs the production build on port 8788 with a dedicated
 * SQLite database so the development database is left untouched.
 */
const PORT = Number(process.env.E2E_PORT ?? 8788);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run build && NODE_ENV=production PORT=8788 APP_ORIGIN=http://127.0.0.1:8788 DB_PATH=data/souq.db npm start',
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});

import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a production build of the web app backed by the
 * seeded demo database.
 *
 *   ATLAS_TEST_BASE_URL     use an app that is already running (CI does this)
 *   PLAYWRIGHT_CHROME_PATH  use an installed Chrome instead of Playwright's download
 */
const externalBaseUrl = process.env.ATLAS_TEST_BASE_URL;
const chromePath = process.env.PLAYWRIGHT_CHROME_PATH;

export default defineConfig({
  testDir: 'tests/e2e',
  // The tests share the demo accounts, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: externalBaseUrl ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        launchOptions: chromePath ? { executablePath: chromePath } : {},
      },
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'npm run build && npm run start',
        url: 'http://localhost:3000/api/v1/health',
        reuseExistingServer: true,
        timeout: 240_000,
      },
});

import { defineConfig, devices } from '@playwright/test';

// The browser tests start two servers: the API with an in-memory database and known accounts (port 4010),
// and the Vite dev server (port 5173).
// Same site (default): Vite proxies /api to the API, so the cookies are same-site.
// Cross site (E2E_CROSS_SITE=1): the page on localhost:5173 calls the API on 127.0.0.1:4010 directly, with
// Secure SameSite=None cookies, as the production app does (Hostinger and Render are different sites).
const CROSS_SITE = process.env.E2E_CROSS_SITE === '1';

export default defineConfig({
  testDir: './e2e',
  // The cross-site run covers the session behaviour, where the cookies matter most.
  testMatch: CROSS_SITE ? /session\.spec\.ts/ : undefined,
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: CROSS_SITE ? 'npm run e2e:server:cross-site' : 'npm run e2e:server',
      cwd: '../backend',
      url: 'http://127.0.0.1:4010/api/health',
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      // A short poll so the status change shows within the test time.
      env: CROSS_SITE
        ? { VITE_API_BASE_URL: 'http://127.0.0.1:4010/api', VITE_POLL_INTERVAL_MS: '1000' }
        : { API_PROXY_TARGET: 'http://127.0.0.1:4010', VITE_POLL_INTERVAL_MS: '1000' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

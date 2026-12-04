import { defineConfig, devices } from '@playwright/test';

// The browser tests start two servers: the API with an in-memory database and known accounts (port 4010),
// and the Vite dev server (port 5173) that proxies /api to it.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run e2e:server',
      cwd: '../backend',
      url: 'http://127.0.0.1:4010/api/health',
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      // A short poll so the status change shows within the test time.
      env: { API_PROXY_TARGET: 'http://127.0.0.1:4010', VITE_POLL_INTERVAL_MS: '1000' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

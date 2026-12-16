import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3002',
    headless: true,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start',
    url: 'http://127.0.0.1:3002/api/health',
    reuseExistingServer: false,
    env: { PORT: '3002', DATA_FILE: `/tmp/aegisproctor-e2e-${process.pid}.json` },
  },
});

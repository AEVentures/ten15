import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8891',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'pnpm build && pnpm exec wrangler dev --port 8891 --var ADMIN_ACCESS_CODE:e2e-admin-access-code-123456',
    url: 'http://127.0.0.1:8891/api/health',
    reuseExistingServer: false,
    timeout: 120_000
  }
});

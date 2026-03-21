import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
       baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],

  webServer: [
    {
      command: 'npm run dev',
      cwd: 'apps/web',
      url: 'http://localhost:3001',
      reuseExistingServer: true,
      env: { NEXT_PUBLIC_API_URL: 'http://localhost:8000' },
    },
    {
      command: 'npm run start:dev',
      cwd: 'apps/api',
      url: 'http://localhost:8000',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});

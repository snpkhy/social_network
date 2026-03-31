import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const rootDir = __dirname;

export default defineConfig({
  testDir: path.join(rootDir, 'tests'),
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

  webServer: {
    command: 'npx turbo run dev --filter=web',
    cwd: rootDir,
    url: 'http://localhost:3001',
    reuseExistingServer: true,
  },
});

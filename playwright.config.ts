import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '.env') });

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['list'],
    ['allure-playwright', { outputFolder: 'allure-results' }],
    process.env.CI ? ['github'] : ['html', { outputFolder: 'test-results' }]
  ],
  use: {
    baseURL: process.env.BASE_URL || 'https://serverest.dev',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },
  projects: [
    {
      name: 'smoke',
      testMatch: /.*\.test\.ts/,
      grep: /@smoke/,
    },
    {
      name: 'regression',
      testMatch: /.*\.test\.ts/,
      grep: /@regression/,
      dependencies: ['smoke'],
    },
    {
      name: 'contract',
      testMatch: /.*\.test\.ts/,
      grep: /@contract/,
    },
    {
      name: 'auth',
      testMatch: /.*\.test\.ts/,
      grep: /@auth/,
    },
    {
      name: 'performance',
      testMatch: /.*\.test\.ts/,
      grep: /@performance/,
      timeout: 120000,
    },
    {
      name: 'concurrency',
      testMatch: /.*\.test\.ts/,
      grep: /@concurrency/,
      workers: 4,
    },
  ],
  timeout: 60000,
  expect: {
    timeout: 10000,
  },
});
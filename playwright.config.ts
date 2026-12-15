import { defineConfig, devices } from '@playwright/test';

const PORT = 4322;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    // The Safari engine, for what a visitor opens on an iPhone this week: the game and the popup that leads to it.
    { name: 'safari', testMatch: /(dinesday|popup)\.spec\.ts$/, use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    // --ignore-lock keeps Astro in the foreground when it detects an agent or CI.
    command: `astro build && astro preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

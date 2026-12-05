import { defineConfig } from '@playwright/test';

// README screenshots: taken against the dev server so the dev seed (src/db/devSeed.ts) is loaded.
// Run with `npm run screenshots`; output goes to docs/screenshots/. Port 5180 matches `npm run dev`.
const baseURL = 'http://127.0.0.1:5180/training/';

export default defineConfig({
  testDir: 'screenshots',
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  timeout: 90_000,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    colorScheme: 'dark',
    serviceWorkers: 'block',
  },
  projects: [{ name: 'screenshots', use: { browserName: 'chromium', channel: 'chromium' } }],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

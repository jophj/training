import { defineConfig } from '@playwright/test';

// The PWA build is served by `vite preview` under the GitHub Pages project base /training/ (D-15).
// Port 4173 with --strictPort, so a collision fails loudly. Never port 4410 (used by another
// project on this machine).
const baseURL = 'http://127.0.0.1:4173/training/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    acceptDownloads: true,
    serviceWorkers: 'allow',
  },
  projects: [
    {
      name: 'chromium-mobile',
      use: { browserName: 'chromium' },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: baseURL,
    env: { PWA_BASE: '/training/' },
    reuseExistingServer: false,
    timeout: 180_000,
  },
});

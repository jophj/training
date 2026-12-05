import { defineConfig } from '@playwright/test';

// The PWA build is served by `vite preview` under the GitHub Pages project base /training/ (D-15).
// The build includes the demo (sample data) at /training/demo/ (npm run build:pages).
// Port 4173 with --strictPort, so a collision fails loudly. Never port 4410 (used by another
// project on this machine). E2E_PORT overrides the port (the preview script reads it too).
const port = process.env.E2E_PORT ?? '4173';
const baseURL = `http://127.0.0.1:${port}/training/`;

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
      // The full Chromium build (new headless mode), not the default headless shell: the shell
      // never fires requestAnimationFrame in some sandboxed shells, which hangs every click.
      use: { browserName: 'chromium', channel: 'chromium' },
    },
  ],
  webServer: {
    command: 'npm run build:pages && npm run preview',
    url: baseURL,
    env: { PWA_BASE: '/training/', E2E_PORT: port, E2E_HARNESS: '1' },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});

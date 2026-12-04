import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaManifest } from './src/pwa/manifest.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const [major = 0, minor = 0, patch = 0] = pkg.version.split('.').map((part) => Number(part));
const appBuild = String(major * 10000 + minor * 100 + patch);

export default defineConfig(({ mode }) => ({
  // Android build serves from the app's own origin root. The PWA is a GitHub Pages
  // project site under /training/ (D-15); hash routing, so no SPA fallback is needed.
  base: mode === 'android' ? '/' : (process.env.PWA_BASE ?? '/training/'),
  plugins: [
    react(),
    VitePWA({
      // Prompt mode: a waiting worker never takes over without a user tap (no silent reload
      // mid-workout). The React hook in UpdatePrompt registers the worker (injectRegister off).
      registerType: 'prompt',
      injectRegister: false,
      manifest: pwaManifest,
      // The Android app serves bundled assets from its own origin; no service worker there.
      disable: mode === 'android',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD__: JSON.stringify(appBuild),
    __PWA_ENABLED__: JSON.stringify(mode !== 'android'),
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'capacitor.config.test.ts'],
    setupFiles: ['fake-indexeddb/auto'],
    environment: 'node',
  },
}));

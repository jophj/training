import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const [major = 0, minor = 0, patch = 0] = pkg.version.split('.').map((part) => Number(part));
const appBuild = String(major * 10000 + minor * 100 + patch);

export default defineConfig(({ mode }) => ({
  // Android build serves from the app's own origin root. The PWA is a GitHub Pages
  // project site under /training/ (D-15); hash routing, so no SPA fallback is needed.
  base: mode === 'android' ? '/' : (process.env.PWA_BASE ?? '/training/'),
  plugins: [react()],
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

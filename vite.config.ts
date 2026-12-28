import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  DEMO_APP_NAME,
  demoPwaManifest,
  prAppName,
  prPwaManifest,
  pwaManifest,
} from './src/pwa/manifest.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

const [major = 0, minor = 0, patch = 0] = pkg.version.split('.').map((part) => Number(part));
const appBuild = String(major * 10000 + minor * 100 + patch);

export default defineConfig(({ mode }) => {
  // `--mode pr` builds the QA preview of one pull request: a sample-data build like the demo, with
  // its own path, database and name.
  const prNumber = mode === 'pr' ? (process.env.PR_NUMBER ?? '') : '';
  const prCommit = mode === 'pr' ? (process.env.PR_COMMIT ?? '').slice(0, 7) : '';
  if (mode === 'pr' && !(/^\d+$/.test(prNumber) && prCommit)) {
    throw new Error('--mode pr needs PR_NUMBER and PR_COMMIT');
  }
  const demo = mode === 'demo' || mode === 'pr';
  const demoDir = prNumber ? `pr-${prNumber}` : 'demo';
  const demoName = prNumber ? prAppName(prNumber) : DEMO_APP_NAME;
  const pwaBase = process.env.PWA_BASE ?? '/training/';
  // Anchored at the start; pwaBase is escaped so its dots and slashes match literally.
  const escapedBase = pwaBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const demoPathPattern = new RegExp(`^${escapedBase}(?:demo|pr-\\d+)(?:[/?]|$)`);
  return {
    // Android build serves from the app's own origin root. The PWA is a GitHub Pages
    // project site under /training/ (D-15); hash routing, so no SPA fallback is needed.
    // Sample-data instances live under it: <PWA_BASE>demo/ and <PWA_BASE>pr-<n>/.
    base: mode === 'android' ? '/' : demo ? `${pwaBase}${demoDir}/` : pwaBase,
    // Sample-data builds go into a dist subfolder so one Pages artifact holds all apps. Android
    // keeps 'dist' (Capacitor webDir).
    build: { outDir: demo ? `dist/${demoDir}` : 'dist' },
    plugins: [
      react(),
      demo && {
        // The demo is a second app on the same origin: title it as such. Throws when the source
        // title is renamed, so the demo cannot silently ship as 'Training'.
        name: 'training-demo-title',
        transformIndexHtml(html: string) {
          const source = '<title>Training</title>';
          if (!html.includes(source)) throw new Error(`index.html has no ${source} to replace`);
          return html.replace(source, `<title>${demoName}</title>`);
        },
      },
      VitePWA({
        // Prompt mode: a waiting worker never takes over without a user tap (no silent reload
        // mid-workout). The React hook in UpdatePrompt registers the worker (injectRegister off).
        registerType: 'prompt',
        injectRegister: false,
        manifest: prNumber ? prPwaManifest(prNumber) : demo ? demoPwaManifest : pwaManifest,
        // The Android app serves bundled assets from its own origin; no service worker there.
        disable: mode === 'android',
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
          navigateFallback: 'index.html',
          // The live worker's scope covers the demo and PR preview paths. Without this it would answer
          // their navigations with the live index.html (T-mh4-02). Those builds have their own worker.
          ...(demo ? {} : { navigateFallbackDenylist: [demoPathPattern] }),
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_BUILD__: JSON.stringify(appBuild),
      __PWA_ENABLED__: JSON.stringify(mode !== 'android'),
      // True only in the e2e web server's build (E2E_HARNESS=1): gates the wheel harness page.
      __E2E_HARNESS__: JSON.stringify(process.env.E2E_HARNESS === '1'),
      // True only in the sample-data builds: `--mode demo` and `--mode pr`.
      __DEMO__: JSON.stringify(demo),
      __PR_NUMBER__: JSON.stringify(prNumber),
      __PR_COMMIT__: JSON.stringify(prCommit),
    },
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'capacitor.config.test.ts'],
      setupFiles: ['fake-indexeddb/auto'],
      environment: 'node',
      // Half the CPUs. At full parallelism (12 workers, 135 files) the Testing Library findBy and
      // waitFor calls (1 s default) time out in a handful of UI tests that pass when run alone.
      maxWorkers: '50%',
    },
  };
});

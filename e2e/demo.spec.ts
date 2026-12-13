import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { DEMO_APP_NAME, pwaManifest } from '../src/pwa/manifest';
import { shellCopy } from '../src/ui/copy/shell';

// The demo at /training/demo/ shares the origin with the live app at /training/. These tests prove
// the two stay apart. Never import a value from src/db/schema.ts here: it reads __DEMO__ at load
// time, which only exists in Vite builds. Use the literal database names instead.
const LIVE_DB = 'training';
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const DEMO_DB = `training-demo-${version}`;

async function waitForServiceWorkerControl(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const controlled = await page.evaluate(() => navigator.serviceWorker.controller !== null);
  if (!controlled) {
    // The first load installs the worker; it controls the page from the next navigation on.
    await page.reload();
  }
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

/** Row count of an object store in a raw IndexedDB database, opened without a version. */
function countStore(page: Page, database: string, store: string) {
  return page.evaluate(
    ([name, storeName]) =>
      new Promise<number>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const connection = request.result;
          const count = connection
            .transaction(storeName, 'readonly')
            .objectStore(storeName)
            .count();
          count.onerror = () => reject(count.error);
          count.onsuccess = () => {
            connection.close();
            resolve(count.result);
          };
        };
      }),
    [database, store],
  );
}

test('the demo stays apart from the live app on the shared origin', async ({ page }) => {
  // The live app first, so its service worker controls /training/ and its scope covers the demo.
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await waitForServiceWorkerControl(page);

  // Simulate a returning visitor whose earlier demo database is still present.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('training-demo');
        request.onerror = () => reject(request.error);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('templates').add({ name: 'Old demo workout' }, 'old');
        };
        request.onsuccess = () => {
          request.result.close();
          resolve();
        };
      }),
  );

  // Pages serves the demo at both paths. Vite preview serves the app shell at the slashless
  // path, so check that this response comes from the network and verify the demo at its base.
  const slashless = await page.goto('/training/demo?visit=returning');
  expect(slashless?.fromServiceWorker()).toBe(false);
  await page.goto('/training/demo/');
  await expect(page).toHaveTitle(DEMO_APP_NAME);
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByText(shellCopy.demo.label, { exact: true }).first()).toBeVisible();

  // The demo seeds the current release even when an older demo database exists.
  await page.goto('/training/demo/#/workouts');
  await expect(page.getByText('Push').first()).toBeVisible({ timeout: 30_000 });

  // T-mh4-02: after a reload the demo is controlled by its own worker, not the live one.
  await page.goto('/training/demo/');
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
    .toMatch(/\/training\/demo\/sw\.js$/);

  // The live app is unchanged: no demo label, and its own database.
  await page.goto('./#/workouts');
  await expect(
    page.getByRole('heading', { level: 1, name: shellCopy.workouts.title }),
  ).toBeVisible();
  await expect(page.getByText(shellCopy.demo.label, { exact: true })).toHaveCount(0);

  // T-mh4-01 database isolation: both databases exist, and the demo's templates never reached
  // the live database.
  const names = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  expect(names).toContain(LIVE_DB);
  expect(names).toContain('training-demo');
  expect(names).toContain(DEMO_DB);
  expect(await countStore(page, 'training-demo', 'templates')).toBe(1);
  expect(await countStore(page, LIVE_DB, 'templates')).toBe(0);
});

test('the live and demo manifests carry their own names', async ({ request }) => {
  const live = await (await request.get('/training/manifest.webmanifest')).json();
  const demo = await (await request.get('/training/demo/manifest.webmanifest')).json();

  expect(live.name).toBe(pwaManifest.name);
  expect(live.name).toBe('Training');
  expect(demo.name).toBe(DEMO_APP_NAME);
  // Relative start_url and scope resolve inside each app's own base.
  expect(live.start_url).toBe('.');
  expect(live.scope).toBe('.');
  expect(demo.start_url).toBe('.');
  expect(demo.scope).toBe('.');
});

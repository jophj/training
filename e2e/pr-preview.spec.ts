import { expect, test } from '@playwright/test';
import { prAppName } from '../src/pwa/manifest';
import { shellCopy } from '../src/ui/copy/shell';

// A PR preview shares the origin with the live app. playwright.config.ts builds one as PR 7.
const PREVIEW = '/training/pr-7/';
const PREVIEW_DB = 'training-pr-7';

test('a PR preview has sample data and stays apart from the live app', async ({ page }) => {
  // The live app first, so its service worker controls /training/, which covers the preview path.
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  const response = await page.goto(PREVIEW);
  expect(response?.fromServiceWorker()).toBe(false);
  await expect(page).toHaveTitle(prAppName('7'));
  await expect(page.getByText('PR 7 · abcdef1', { exact: true }).first()).toBeVisible();

  await page.goto(`${PREVIEW}#/workouts`);
  await expect(page.getByText('Push').first()).toBeVisible({ timeout: 30_000 });

  // The live app is unchanged: its own database, no samples, no preview label.
  await page.goto('./#/workouts');
  await expect(
    page.getByRole('heading', { level: 1, name: shellCopy.workouts.title }),
  ).toBeVisible();
  await expect(page.getByText('PR 7', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Push')).toHaveCount(0);
  const names = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  expect(names).toEqual(expect.arrayContaining(['training', PREVIEW_DB]));
});

test('a PR preview brings old samples up to date', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-06-10T12:00:00'));
  await page.goto(`${PREVIEW}#/workouts`);
  await expect(page.getByText('Push').first()).toBeVisible({ timeout: 30_000 });

  const newestSession = () =>
    page.evaluate(
      (name) =>
        new Promise<string>((resolve, reject) => {
          const request = indexedDB.open(name);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const connection = request.result;
            const all = connection.transaction('sessions').objectStore('sessions').getAll();
            all.onerror = () => reject(all.error);
            all.onsuccess = () => {
              connection.close();
              resolve(
                all.result
                  .map((s: { localDate: string }) => s.localDate)
                  .sort()
                  .at(-1) ?? '',
              );
            };
          };
        }),
      PREVIEW_DB,
    );
  expect((await newestSession()).slice(0, 7)).toBe('2026-06');

  // Six months later, the same browser and database.
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00'));
  await page.reload();
  await expect.poll(async () => (await newestSession()).slice(0, 7)).toBe('2026-12');
});

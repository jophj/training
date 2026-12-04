import { expect, type Page, test } from '@playwright/test';
import { settingsCopy } from '../src/ui/copy/settings';
import { shellCopy } from '../src/ui/copy/shell';

/** The value cell (dd) next to a Settings row label (dt). */
function rowValue(page: Page, label: string) {
  return page
    .locator('dt', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');
}

async function openSettings(page: Page) {
  await page.getByRole('link', { name: shellCopy.train.settingsLabel }).click();
  await expect(page.getByRole('heading', { level: 1, name: settingsCopy.title })).toBeVisible();
}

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

test('after one online load the PWA reopens offline with its stored data (PLAT-02, DATA-01)', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await waitForServiceWorkerControl(page);

  await openSettings(page);
  const firstOpened = rowValue(page, settingsCopy.data.firstOpened);
  await expect(firstOpened).toHaveText(/\d{4}/);
  const firstOpenedText = (await firstOpened.textContent()) ?? '';
  expect(firstOpenedText).not.toBe('');

  await context.setOffline(true);
  await page.goto('./');
  await page.reload();

  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  // The network really is down: a request the service worker has not precached fails.
  const probe = await page.evaluate(() =>
    fetch(`not-precached-${Date.now()}.json`, { cache: 'no-store' }).then(
      () => 'reached',
      () => 'failed',
    ),
  );
  expect(probe).toBe('failed');

  await page.getByRole('link', { name: shellCopy.nav.stats }).click();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.stats.title })).toBeVisible();
  await page.getByRole('link', { name: shellCopy.nav.train }).click();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();

  await openSettings(page);
  await expect(rowValue(page, settingsCopy.data.firstOpened)).toHaveText(firstOpenedText);

  await context.setOffline(false);
});

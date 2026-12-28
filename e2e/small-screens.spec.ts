import { expect, type Page, test } from '@playwright/test';
import { loggingCopy } from '../src/ui/copy/logging';
import { sessionCopy } from '../src/ui/copy/session';

// Layout on short and narrow screens, on the demo build because its sample data fills the screens.

async function openTrain(page: Page) {
  await page.goto('./demo/#/workouts');
  await expect(page.getByText('Push').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('nav a').first().tap();
  await expect(page).toHaveURL(/#\/$/);
}

async function startPush(page: Page) {
  await openTrain(page);
  await page
    .getByRole('button', { name: /^Start Push/ })
    .first()
    .tap();
  await expect(page).toHaveURL(/#\/session$/);
  await expect(page.getByRole('button', { name: /^Log set \d+/ }).first()).toBeVisible();
}

/** How far the document itself scrolls; the screens scroll inside, so this stays 0. */
function documentScroll(page: Page) {
  return page.evaluate(() => {
    window.scrollTo(0, 9999);
    return window.scrollY;
  });
}

test('landscape: the Log sheet buttons stay on screen', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await startPush(page);
  await page
    .getByRole('button', { name: /^Log set \d+/ })
    .first()
    .tap();
  const cancel = page.getByRole('button', { name: loggingCopy.cancel, exact: true });
  await expect(cancel).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /^Log [\d.]+ × \d+ · RIR/ })).toBeInViewport({
    ratio: 1,
  });
});

test('320 px: the session page never scrolls as a whole', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await startPush(page);
  expect(await documentScroll(page)).toBe(0);
  await expect(page.getByRole('button', { name: sessionCopy.header.menu })).toBeInViewport();
});

test('a tab opens at the top after another tab was scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openTrain(page);
  const scroller = page.locator('main');
  await expect
    .poll(() =>
      scroller.evaluate((element) => {
        element.scrollTop = 9999;
        return element.scrollTop;
      }),
    )
    .toBeGreaterThan(0);
  await page.locator('nav a').nth(1).tap();
  await expect(page).toHaveURL(/#\/workouts$/);
  expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
  expect(await documentScroll(page)).toBe(0);
});

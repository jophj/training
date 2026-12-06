import { expect, type Locator, type Page, test } from '@playwright/test';
import { shellCopy } from '../src/ui/copy/shell';

// The desktop column (quick 261206-ogc) is checked by geometry at desktop width, and the
// unchanged mobile layout at the project's 390x844 touch viewport.

function viewportWidth(page: Page) {
  return page.evaluate(() => document.documentElement.clientWidth);
}

/** The element is a centered column of at most 480px with empty space on both sides. */
async function expectInColumn(page: Page, locator: Locator) {
  const vw = await viewportWidth(page);
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      if (!box) return 'no box';
      const problems: string[] = [];
      if (box.width < 470 || box.width > 480) problems.push(`width ${box.width}`);
      if (Math.abs(box.x + box.width / 2 - vw / 2) > 2) {
        problems.push(`center ${box.x + box.width / 2}`);
      }
      if (box.x < 300) problems.push(`left gap ${box.x}`);
      if (vw - (box.x + box.width) < 300) problems.push(`right gap ${vw - (box.x + box.width)}`);
      return problems.join(', ');
    })
    .toBe('');
}

/** The element starts at x=0 and fills the viewport width. */
async function expectFullWidth(page: Page, locator: Locator) {
  const vw = await viewportWidth(page);
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      if (!box) return 'no box';
      const problems: string[] = [];
      if (Math.abs(box.x) > 0.5) problems.push(`x ${box.x}`);
      if (Math.abs(box.width - vw) > 0.5) problems.push(`width ${box.width} of ${vw}`);
      return problems.join(', ');
    })
    .toBe('');
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('tab shell is a centered phone-width column', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: shellCopy.nav.label });
    await expect(nav).toBeVisible();
    await expectInColumn(page, nav);
    const navBox = await nav.boundingBox();
    const mainBox = await page.getByRole('main').boundingBox();
    expect(navBox).not.toBeNull();
    expect(mainBox).not.toBeNull();
    if (navBox && mainBox) {
      expect(mainBox.x).toBeGreaterThanOrEqual(navBox.x - 1);
      expect(mainBox.x + mainBox.width).toBeLessThanOrEqual(navBox.x + navBox.width + 1);
    }
  });
});

test.describe('mobile', () => {
  test('tab bar spans the full viewport, unchanged', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: shellCopy.nav.label });
    await expect(nav).toBeVisible();
    await expectFullWidth(page, nav);
  });
});

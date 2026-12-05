import { expect, type Locator, test } from '@playwright/test';
import { restCopy } from '../src/ui/copy/rest';
import { E2E_NOW, openLogSheet, sheetLogButton, startSession } from './phase3-data';

// The rest timer in a production build with a controlled browser clock (LOG-05): started by
// logging a set, shown as m:ss from the stored end time, moved by -30s, kept across a reload,
// counting up after the end with only Hide, and removed by Hide and Skip. The clock is installed
// before the first navigation and keeps running, so each reading is checked against a window of a
// few seconds instead of one exact second: the page needs a moment between a tap and the paint.

const EXERCISE = 'Barbell Bench Press';

/** The timer text as seconds: '1:30' is 90. */
async function seconds(timer: Locator): Promise<number> {
  const text = (await timer.textContent()) ?? '';
  const match = /^(\d+):(\d{2})$/.exec(text.trim());
  if (match === null) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** The timer reads within `slack` seconds below `expected` (time only moves forward). */
async function expectRemaining(timer: Locator, expected: number, slack = 3) {
  await expect
    .poll(
      async () => {
        const value = await seconds(timer);
        return value <= expected && value >= expected - slack;
      },
      { message: `timer within ${slack}s below ${expected}s` },
    )
    .toBe(true);
}

test('rest timer: start, shorten, reload, end, hide and skip (LOG-05)', async ({ page }) => {
  await page.clock.install({ time: E2E_NOW });
  await page.goto('./');
  await startSession(page, 'Push', EXERCISE);

  const region = page.getByRole('region', { name: restCopy.region });
  const timer = region.getByRole('timer');
  await expect(region).toHaveCount(0);

  // Logging a set starts a 2:00 rest.
  await openLogSheet(page, 1);
  await sheetLogButton(page).tap();
  await expect(region).toBeVisible();
  await expect(region.getByText(restCopy.label, { exact: true })).toBeVisible();
  await expectRemaining(timer, 120);

  // The browser clock moved 30 s: 1:30.
  await page.clock.fastForward('00:30');
  await expectRemaining(timer, 90);

  // -30s: 1:00.
  await page.getByRole('button', { name: restCopy.shortenLabel }).tap();
  await expectRemaining(timer, 60);

  // A reload keeps the remaining time (it lives in the device-local row, not in a counter).
  await page.reload();
  await expect(page).toHaveURL(/#\/session$/);
  await expect(region).toBeVisible();
  await expectRemaining(timer, 60, 6);

  // Past the end: 'Rest over' counting up, and only Hide is left.
  await page.clock.fastForward('01:01');
  await expect(region.getByText(restCopy.overLabel, { exact: true })).toBeVisible();
  await expect(timer).toHaveText(/^\+0:0\d$/);
  await expect(page.getByRole('button', { name: restCopy.hideLabel })).toBeVisible();
  await expect(page.getByRole('button', { name: restCopy.shortenLabel })).toHaveCount(0);
  await expect(page.getByRole('button', { name: restCopy.lengthenLabel })).toHaveCount(0);
  await expect(page.getByRole('button', { name: restCopy.skipLabel })).toHaveCount(0);

  // Hide removes the bar.
  await page.getByRole('button', { name: restCopy.hideLabel }).tap();
  await expect(region).toHaveCount(0);

  // A new set shows it again at 2:00, and Skip removes it.
  await openLogSheet(page, 2);
  await sheetLogButton(page).tap();
  await expect(region).toBeVisible();
  await expectRemaining(timer, 120);
  await page.getByRole('button', { name: restCopy.skipLabel }).tap();
  await expect(region).toHaveCount(0);
});

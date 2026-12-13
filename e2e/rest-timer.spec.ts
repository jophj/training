import { expect, type Locator, test } from '@playwright/test';
import { restCopy } from '../src/ui/copy/rest';
import { E2E_NOW, openLogSheet, sheetLogButton, startSession } from './phase3-data';

// The rest stopwatch in a production build with a controlled browser clock (LOG-05): started at
// 0:00 by logging a set, counting up as m:ss from the stored start time, kept across a reload,
// never ending and never hiding, without any button, and restarted at 0:00 by the next logged set.
// The clock is installed before the first navigation and keeps running, so each reading is checked
// against a window of a few seconds instead of one exact second: the page needs a moment between a
// tap and the paint.

const EXERCISE = 'Barbell Bench Press';

/** The timer text as seconds: '1:30' is 90. */
async function seconds(timer: Locator): Promise<number> {
  const text = (await timer.textContent()) ?? '';
  const match = /^(\d+):(\d{2})$/.exec(text.trim());
  if (match === null) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** The timer reads between `expected` and `expected + slack` seconds (time only moves forward). */
async function expectElapsed(timer: Locator, expected: number, slack = 3) {
  await expect
    .poll(
      async () => {
        const value = await seconds(timer);
        return value >= expected && value <= expected + slack;
      },
      { message: `timer within ${slack}s above ${expected}s` },
    )
    .toBe(true);
}

test('rest stopwatch: start, count up, reload, no end, restart on the next set (LOG-05)', async ({
  page,
}) => {
  await page.clock.install({ time: E2E_NOW });
  await page.goto('./');
  await startSession(page, 'Push', EXERCISE);

  const region = page.getByRole('region', { name: restCopy.region });
  const timer = region.getByRole('timer');
  await expect(region).toHaveCount(0);

  // Saving the set starts the stopwatch from when the sheet opened.
  await openLogSheet(page, 1);
  await page.clock.fastForward('00:15');
  await expect(region).toHaveCount(0);
  await sheetLogButton(page).tap();
  await expect(region).toBeVisible();
  await expect(region.getByText(restCopy.label, { exact: true })).toBeVisible();
  await expectElapsed(timer, 15);
  await expect(region.getByRole('button')).toHaveCount(0);

  // Another 90 seconds brings the elapsed time to 1:45.
  await page.clock.fastForward('01:30');
  await expectElapsed(timer, 105);

  // A reload keeps the elapsed time (it lives in the device-local row, not in a counter).
  await page.reload();
  await expect(page).toHaveURL(/#\/session$/);
  await expect(region).toBeVisible();
  await expectElapsed(timer, 105, 6);

  // Ten minutes later it is still there and still counting: no end, no hide.
  await page.clock.fastForward('10:00');
  await expect(region).toBeVisible();
  await expectElapsed(timer, 705, 6);

  // The next logged set restarts it at 0:00.
  await openLogSheet(page, 2);
  await sheetLogButton(page).tap();
  await expect(region).toBeVisible();
  await expectElapsed(timer, 0);
});

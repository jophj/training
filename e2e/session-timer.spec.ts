import { expect, type Locator, test } from '@playwright/test';
import { restCopy, sessionTimerCopy } from '../src/ui/copy/rest';
import { E2E_NOW, openLogSheet, sheetLogButton, startSession } from './phase3-data';

// The session clock in a production build with a controlled browser clock: shown on the right of
// the bottom bar from the moment the session opens (before any set), the rest stopwatch on the left
// once a set is logged, derived from the stored start so a reload keeps it, and h:mm:ss from one
// hour on. The clock is installed before the first navigation and keeps running, so each reading is
// checked against a window of seconds instead of one exact second.

const EXERCISE = 'Barbell Bench Press';

/** The timer text as seconds: '1:30' is 90 and '1:02:03' is 3723. */
async function seconds(timer: Locator): Promise<number> {
  const text = ((await timer.textContent()) ?? '').trim();
  const parts = /^(?:(\d+):)?(\d+):(\d{2})$/.exec(text);
  if (parts === null) return Number.NaN;
  return Number(parts[1] ?? 0) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
}

/** The timer reads between `expected` and `expected + slack` seconds (time only moves forward). */
async function expectAtLeast(timer: Locator, expected: number, slack: number) {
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

test('session clock: before the first set, left and right layout, reload, h:mm:ss', async ({
  page,
}) => {
  await page.clock.install({ time: E2E_NOW });
  await page.goto('./');
  await startSession(page, 'Push', EXERCISE);

  const sessionRegion = page.getByRole('region', { name: sessionTimerCopy.region });
  const restRegion = page.getByRole('region', { name: restCopy.region });
  const sessionTimer = sessionRegion.getByRole('timer');

  // Before any set: the session clock shows (startSession needs real seconds), the rest half does not.
  await expect(sessionRegion).toBeVisible();
  await expect(sessionRegion.getByText(sessionTimerCopy.label, { exact: true })).toBeVisible();
  await expectAtLeast(sessionTimer, 0, 20);
  await expect(restRegion).toHaveCount(0);

  await page.clock.fastForward('02:00');
  await expectAtLeast(sessionTimer, 120, 25);
  await expect(restRegion).toHaveCount(0);

  // Logging a set shows Rest on the left and keeps Session on the right edge of the bar.
  await openLogSheet(page, 1);
  await sheetLogButton(page).tap();
  await expect(restRegion).toBeVisible();
  await expectAtLeast(restRegion.getByRole('timer'), 0, 3);
  const restBox = await restRegion.boundingBox();
  const sessionBox = await sessionRegion.boundingBox();
  expect(restBox).not.toBeNull();
  expect(sessionBox).not.toBeNull();
  if (restBox === null || sessionBox === null) return;
  expect(restBox.x + restBox.width).toBeLessThanOrEqual(sessionBox.x + 0.5);
  const viewport = page.viewportSize();
  const viewportWidth = viewport?.width ?? 390;
  expect(viewportWidth - (sessionBox.x + sessionBox.width)).toBeLessThanOrEqual(20);

  // A reload keeps the clock: it derives from the stored start.
  await page.reload();
  await expect(page).toHaveURL(/#\/session$/);
  await expect(sessionRegion).toBeVisible();
  await expect(restRegion).toBeVisible();
  await expectAtLeast(sessionTimer, 120, 30);

  // An hour later it reads h:mm:ss.
  await page.clock.fastForward('01:00:00');
  await expect(sessionTimer).toHaveText(/^\d+:\d{2}:\d{2}$/);
  await expectAtLeast(sessionTimer, 3720, 35);
});

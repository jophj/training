import { expect, type Page, test } from '@playwright/test';
import { BUNDLED_EXERCISES } from '../src/domain/exercises/bundled.generated';
import { formatKg, formatRir } from '../src/domain/units';
import { loggingCopy } from '../src/ui/copy/logging';
import { recapCopy } from '../src/ui/copy/recap';
import { sessionCopy } from '../src/ui/copy/session';
import { shellCopy } from '../src/ui/copy/shell';
import { volumeCopy } from '../src/ui/copy/volume';

// The whole improvised-workout flow in a touch-emulated mobile browser with the network down
// (PLAT-02, SESS-10, success criteria 1, 2 and 4 as far as a browser can show them): start, log
// two sets, reload with nothing lost, Escape closes the Log sheet without logging, finish, then
// start again with the same label and prefill from last time. A phone-only remainder (process
// kill, hardware Back, keyboard, system bars) is listed in 02-MANUAL-TESTS.md.

const EXERCISE = 'Barbell Bench Press';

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

function wheel(page: Page, name: string) {
  return page.getByRole('spinbutton', { name, exact: true });
}

/** The Log button of the open sheet: 'Log 82.5 × 7 · RIR 0.5'. */
function sheetLogButton(page: Page) {
  return page.getByRole('button', { name: /^Log [\d.]+ × \d+ · RIR [\d.]+$/ });
}

function setRows(page: Page) {
  return page.getByRole('listitem');
}

async function wheelValue(page: Page, name: string): Promise<number> {
  const value = await wheel(page, name).getAttribute('aria-valuenow');
  return Number(value);
}

/** One-tap start, the label through the session menu, then an exercise found by typing. */
async function startSession(page: Page, label: string, query: string) {
  await page.getByRole('button', { name: sessionCopy.train.improviseName, exact: true }).tap();
  await expect(page).toHaveURL(/#\/session$/);
  await page.getByRole('button', { name: sessionCopy.header.menu }).tap();
  await page.getByRole('menuitem', { name: sessionCopy.header.addLabel }).tap();
  const labelField = page.getByLabel(sessionCopy.start.labelField);
  await labelField.fill(label);
  await page.getByRole('button', { name: sessionCopy.label.save }).tap();
  await expect(labelField).toHaveCount(0);
  await page.getByRole('button', { name: sessionCopy.card.add }).tap();
  await page.getByRole('textbox', { name: sessionCopy.start.exerciseField }).fill(query);
  await page.getByRole('button', { name: new RegExp(`^${EXERCISE}`) }).tap();
}

async function openLogSheet(page: Page, n: number) {
  await page.getByRole('button', { name: sessionCopy.card.logSet(n) }).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toBeVisible();
  await expect(sheetLogButton(page)).toBeVisible();
  // The sheet slides in; let it come to rest before anything is tapped on it.
  await page.waitForTimeout(400);
}

test('offline: start, log, reload, finish and start again with the same label (SESS-10)', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await waitForServiceWorkerControl(page);
  await context.setOffline(true);

  // Start: one tap, then the label 'Push' and a bundled exercise found by typing.
  await startSession(page, 'Push', 'bench');
  await expect(page.getByRole('heading', { level: 1, name: 'Push' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: EXERCISE })).toBeVisible();

  // Set 1: the reps wheel moved one step from the keyboard, then Log.
  await openLogSheet(page, 1);
  const repsWheel = wheel(page, loggingCopy.wheelNames.reps);
  const repsBefore = await wheelValue(page, loggingCopy.wheelNames.reps);
  await repsWheel.focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.reps)).not.toBe(repsBefore);
  // Settle: the Log button text follows the wheel, so read the values from the wheels.
  const firstSet = {
    kg: await wheelValue(page, loggingCopy.wheelNames.kg),
    reps: await wheelValue(page, loggingCopy.wheelNames.reps),
    rir: await wheelValue(page, loggingCopy.wheelNames.rir),
  };
  await sheetLogButton(page).tap();
  await expect(setRows(page)).toHaveCount(1);

  // Set 2: the prefill (previous set) is enough, just Log.
  await openLogSheet(page, 2);
  await sheetLogButton(page).tap();
  await expect(setRows(page)).toHaveCount(2);

  // Reload with the network still down: back on /session with both sets.
  await page.reload();
  await expect(page).toHaveURL(/#\/session$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Push' })).toBeVisible();
  await expect(setRows(page)).toHaveCount(2);

  // Escape closes an open Log sheet without logging.
  await openLogSheet(page, 3);
  await page.keyboard.press('Escape');
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);
  await expect(setRows(page)).toHaveCount(2);

  // Finish: confirm opens the recap of the session, Done returns to Train with no Active session
  // card.
  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await page.getByRole('button', { name: recapCopy.done, exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: sessionCopy.train.activeHeading })).toHaveCount(0);

  // Again: ' push ' is stored as 'Push', and set 1 prefills from last time.
  await startSession(page, ' push ', 'bench');
  await expect(page.getByRole('heading', { level: 1, name: 'Push', exact: true })).toBeVisible();
  await openLogSheet(page, 1);
  await expect(
    page.getByText(
      loggingCopy.sheet.prefillLastTime(
        1,
        formatKg(Math.round(firstSet.kg * 100)),
        firstSet.reps,
        formatRir(Math.round(firstSet.rir * 2)),
      ),
    ),
  ).toBeVisible();
  expect(await wheelValue(page, loggingCopy.wheelNames.reps)).toBe(firstSet.reps);
  await page.keyboard.press('Escape');
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);

  // UI-SPEC backstop: the longest bundled name wraps inside its row at 360px, no overflow.
  const longest = BUNDLED_EXERCISES.reduce((best, row) =>
    row.name.length > best.name.length ? row : best,
  ).name;
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole('button', { name: sessionCopy.card.add }).tap();
  await page.getByRole('textbox', { name: sessionCopy.start.exerciseField }).fill(longest);
  const row = page.getByRole('button').filter({ hasText: longest }).first();
  await expect(row).toBeVisible();
  await row.scrollIntoViewIfNeeded();
  const metrics = await row.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      left: rect.left,
      right: rect.right,
      pageScrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });
  expect(metrics.viewportWidth).toBe(360);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.left).toBeGreaterThanOrEqual(0);
  expect(metrics.right).toBeLessThanOrEqual(metrics.viewportWidth);
  expect(metrics.pageScrollWidth).toBeLessThanOrEqual(metrics.viewportWidth);

  await context.setOffline(false);
});

test('one tap starts an unlabeled session and exercises are added on the fly', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: sessionCopy.train.improviseName, exact: true }).tap();

  await expect(page).toHaveURL(/#\/session$/);
  await expect(page.getByRole('heading', { level: 1, name: sessionCopy.untitled })).toBeVisible();
  await expect(page.getByText(volumeCopy.session.noBaselineUnlabeled)).toBeVisible();

  await page.getByRole('button', { name: sessionCopy.card.add }).tap();
  await page.getByRole('textbox', { name: sessionCopy.start.exerciseField }).fill('bench');
  await page.getByRole('button', { name: new RegExp(`^${EXERCISE}`) }).tap();
  await expect(page.getByRole('heading', { level: 2, name: EXERCISE })).toBeVisible();

  await openLogSheet(page, 1);
  await sheetLogButton(page).tap();
  await expect(setRows(page)).toHaveCount(1);

  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const dialog = page.getByRole('dialog', { name: sessionCopy.dialogs.finish.title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();
  // Finish opens the recap; Done returns to Train.
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await page.getByRole('button', { name: recapCopy.done, exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
});

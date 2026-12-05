import { expect, test } from '@playwright/test';
import { loggingCopy } from '../src/ui/copy/logging';
import { sessionCopy } from '../src/ui/copy/session';
import { volumeCopy } from '../src/ui/copy/volume';
import {
  BENCH_NAME,
  E2E_NOW,
  importBackupFile,
  openLogSheet,
  setRows,
  sheetLogButton,
  startSession,
  volumeBackup,
  wheel,
  wheelValue,
} from './phase3-data';

// What to beat, in a production build in a touch-emulated mobile browser (SESS-05, LOG-04): the
// session volume card against the last session with the same label, and the exercise card against
// last time. The numbers are the prototype's. The fixture is imported through Settings, so the
// real validation and import path run. The clock is installed before the first navigation so
// 'Mon 30 Nov' reads without a year.

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: E2E_NOW });
});

test('import last Push, start Push, log two sets: what to beat (SESS-05, LOG-04)', async ({
  page,
}) => {
  await page.goto('./');
  await importBackupFile(page, volumeBackup());
  await startSession(page, 'Push', BENCH_NAME);
  await expect(page.getByRole('heading', { level: 2, name: BENCH_NAME })).toBeVisible();

  const sessionCard = page.getByRole('region', { name: volumeCopy.session.region });
  await expect(sessionCard.getByText(volumeCopy.session.heading('Push'))).toBeVisible();
  await expect(sessionCard.getByText('Mon 30 Nov', { exact: true })).toBeVisible();

  // Last time on the card: date and working-set count (the warm-up is not counted), then the
  // working rows with last time's sets beside them and the warm-up as a fifth row.
  await expect(
    page.getByText(volumeCopy.card.lastLine('Mon 30 Nov', 4), { exact: true }),
  ).toBeVisible();
  await expect(setRows(page)).toHaveCount(5);
  const first = setRows(page).first();
  await expect(first).toContainText(sessionCopy.card.lastLoadReps('80', 8));
  await expect(first).toContainText(sessionCopy.card.lastRir('2'));
  await expect(sessionCard.getByText('0', { exact: true })).toBeVisible();

  // Set 1: the prefill from last time is enough.
  await openLogSheet(page, 1);
  expect(await wheelValue(page, loggingCopy.wheelNames.kg)).toBe(80);
  expect(await wheelValue(page, loggingCopy.wheelNames.reps)).toBe(8);
  expect(await wheelValue(page, loggingCopy.wheelNames.rir)).toBe(2);
  await sheetLogButton(page).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);
  await expect(sessionCard.getByText('640', { exact: true })).toBeVisible();

  // Set 2: one keyboard step up on the kg wheel, 82.5 x 8 at RIR 1.
  await openLogSheet(page, 2);
  const kgWheel = wheel(page, loggingCopy.wheelNames.kg);
  await kgWheel.focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(82.5);
  expect(await wheelValue(page, loggingCopy.wheelNames.reps)).toBe(8);
  expect(await wheelValue(page, loggingCopy.wheelNames.rir)).toBe(1);
  await sheetLogButton(page).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);

  // 640 + 660 = 1,300 of last time's 2,305: 1,005 to go, on the session card and the exercise card.
  await expect(sessionCard.getByText('1,300', { exact: true })).toBeVisible();
  await expect(
    sessionCard.getByText(volumeCopy.session.lastTotal('2,305'), { exact: true }),
  ).toBeVisible();
  await expect(
    sessionCard.getByText(volumeCopy.session.toGo('1,005'), { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('1,300', { exact: true })).toHaveCount(2);
  await expect(page.getByText(volumeCopy.card.lastTotal('2,305'), { exact: true })).toHaveCount(2);
  await expect(page.getByText(volumeCopy.card.toGo('1,005'), { exact: true })).toHaveCount(2);

  // Top-set e1RM against last time's, and the difference.
  await expect(page.getByText(volumeCopy.card.e1rmLabel, { exact: true })).toBeVisible();
  await expect(page.getByText('107.3', { exact: true })).toBeVisible();
  await expect(page.getByText(volumeCopy.card.e1rmLast('106.7'), { exact: true })).toBeVisible();
  await expect(page.getByText('+0.6', { exact: true })).toBeVisible();

  // Row 1 still shows last time's set beside the logged one.
  await expect(setRows(page).first()).toContainText(sessionCopy.card.lastLoadReps('80', 8));
  await expect(setRows(page).first()).toContainText(sessionCopy.card.lastRir('2'));
});

test('the first session of a new label has nothing to compare (SESS-05)', async ({ page }) => {
  await page.goto('./');
  await importBackupFile(page, volumeBackup());
  await startSession(page, 'Legs', BENCH_NAME);
  await expect(page.getByRole('heading', { level: 1, name: 'Legs' })).toBeVisible();

  const sessionCard = page.getByRole('region', { name: volumeCopy.session.region });
  await expect(sessionCard.getByText(volumeCopy.session.noBaseline('Legs'))).toBeVisible();
  await expect(sessionCard.getByText(volumeCopy.session.noBaselineHeading)).toBeVisible();
  await expect(sessionCard.getByText(volumeCopy.session.heading('Legs'))).toHaveCount(0);
  // The exercise itself still has a last time, under another label.
  await expect(
    page.getByText(volumeCopy.card.lastLine('Mon 30 Nov', 4), { exact: true }),
  ).toBeVisible();
});

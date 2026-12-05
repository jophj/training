import { expect, test } from '@playwright/test';
import { loggingCopy } from '../src/ui/copy/logging';
import { sessionCopy } from '../src/ui/copy/session';
import { volumeCopy } from '../src/ui/copy/volume';
import {
  BENCH_NAME,
  DIP_NAME,
  E2E_NOW,
  importBackupFile,
  narrowBackup,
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

  // Set 2 prefills from set 1 of this session (80 x 8 at RIR 2). One keyboard page step (2.5 kg)
  // up on the kg wheel and two steps down on the RIR wheel: 82.5 x 8 at RIR 1.
  await openLogSheet(page, 2);
  const kgWheel = wheel(page, loggingCopy.wheelNames.kg);
  await kgWheel.focus();
  await page.keyboard.press('PageUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(82.5);
  await wheel(page, loggingCopy.wheelNames.rir).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.rir)).toBe(1);
  expect(await wheelValue(page, loggingCopy.wheelNames.reps)).toBe(8);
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

// UI-SPEC backstops at 360 px: nothing in the volume card or the set grid overflows or is cut
// off. An ACTIVE 'Pull' session (volume 12,345 against 13,775) holds a bodyweight exercise whose
// set carries 112.5 kg added load, with 12.5 kg x 10 as last time.
test('360 px: five-digit volume wraps, loads break after BW and nothing overflows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./');
  await importBackupFile(page, narrowBackup());
  await page.goto('./#/session');
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();

  const card = page.getByRole('region', { name: volumeCopy.session.region });
  const total = card.getByText('12,345', { exact: true });
  const lastTotal = card.getByText(volumeCopy.session.lastTotal('13,775'), { exact: true });
  const toGo = card.getByText(volumeCopy.session.toGo('1,430'), { exact: true });
  await expect(total).toBeVisible();
  await expect(lastTotal).toBeVisible();
  await expect(toGo).toBeVisible();
  // No bodyweight entry exists: only the added load counts, and the card says so.
  await expect(card.getByText(volumeCopy.session.bodyweightMissing)).toBeVisible();

  const box = async (locator: typeof total) => {
    const rect = await locator.boundingBox();
    if (rect === null) throw new Error('element has no box');
    return rect;
  };
  const cardBox = await box(card);
  const totalBox = await box(total);
  const toGoBox = await box(toGo);
  // The right side wraps onto its own line below the total, inside the card.
  expect(toGoBox.y).toBeGreaterThanOrEqual(totalBox.y + totalBox.height - 1);
  expect(toGoBox.x).toBeGreaterThanOrEqual(cardBox.x);
  expect(toGoBox.x + toGoBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
  expect(totalBox.x + totalBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);

  // The dip card is the open one (its set was logged last). One row: last time's set and this one.
  await expect(page.getByRole('heading', { level: 2, name: DIP_NAME })).toBeVisible();
  const row = setRows(page).first();
  const kgCell = row.getByText('BW+112.5', { exact: true });
  const repsCell = row.getByText('10', { exact: true });
  const lastCell = row.getByText('BW+12.5×10', { exact: true });
  await expect(kgCell).toBeVisible();
  await expect(lastCell).toBeVisible();
  // 'BW+112.5' does not fit the KG column: it breaks after 'BW', onto a second line.
  const kgBox = await box(kgCell);
  const repsBox = await box(repsCell);
  expect(kgBox.height).toBeGreaterThan(repsBox.height * 1.5);
  // 'BW+12.5×10' fits the LAST column untruncated.
  const lastBox = await box(lastCell);
  const rowBox = await box(row);
  expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(kgBox.x + 1);
  expect(lastBox.x).toBeGreaterThanOrEqual(rowBox.x);

  // No element inside the volume card or the set grid is wider than its box, and the page itself
  // does not scroll sideways.
  const overflowing = await page.evaluate(() => {
    const roots = [
      document.querySelector('section[aria-label="Session volume"]'),
      ...document.querySelectorAll('ul'),
    ];
    const bad: string[] = [];
    for (const root of roots) {
      if (root === null) continue;
      for (const element of [root, ...root.querySelectorAll('*')]) {
        // The visually hidden spoken text is a clipped 1px box by design.
        if (element.clientWidth > 1 && element.scrollWidth > element.clientWidth) {
          bad.push(`${element.tagName} ${(element.textContent ?? '').slice(0, 30)}`);
        }
      }
    }
    return { bad, page: document.documentElement.scrollWidth, viewport: window.innerWidth };
  });
  expect(overflowing.bad).toEqual([]);
  expect(overflowing.viewport).toBe(360);
  expect(overflowing.page).toBeLessThanOrEqual(360);
});

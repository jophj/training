import { expect, type Locator, type Page, test } from '@playwright/test';
import { historyCopy } from '../src/ui/copy/history';
import { loggingCopy } from '../src/ui/copy/logging';
import { recapCopy } from '../src/ui/copy/recap';
import { sessionCopy } from '../src/ui/copy/session';
import { shellCopy } from '../src/ui/copy/shell';
import { workoutsCopy } from '../src/ui/copy/workouts';
import {
  E2E_NOW,
  importBackupFile,
  openLogSheet,
  startSession,
  wheel,
  wheelValue,
} from './phase3-data';
import {
  HISTORY_BENCH,
  HISTORY_ROW,
  HISTORY_WORKOUT,
  historyBackup,
  LONG_LABEL,
  LONG_SOURCE_NAME,
  LONG_TARGET_NAME,
  LONG_WORKOUT,
  narrowHistoryBackup,
} from './phase4-data';

// History in a production build in a touch-emulated mobile browser (HIST-01, HIST-02, TMPL-03,
// SESS-04, success criterion 4): browse finished sessions, correct a set and see the edit as the
// next session's prefill, delete a set and see the renumbering, save a session as a workout, and
// the 360 px layout backstops of 04-UI-SPEC. The fixtures are imported through Settings, so the
// real validation and import path run. The clock is installed before the first navigation so
// 'Tue 1 Dec' reads without a year.

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: E2E_NOW });
});

const PULL_DATE = 'Tue 1 Dec';
const PUSH_DATE = 'Mon 30 Nov';

async function openTrain(page: Page) {
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
}

/** Bottom nav: Workouts, then the History segment. */
async function openHistory(page: Page) {
  await page
    .getByRole('navigation', { name: shellCopy.nav.label })
    .getByRole('link', { name: shellCopy.nav.workouts })
    .tap();
  await page
    .getByRole('radiogroup', { name: workoutsCopy.segments.label })
    .getByText(workoutsCopy.segments.history, { exact: true })
    .tap();
  await expect(page).toHaveURL(/#\/history$/);
}

function historyRows(page: Page): Locator {
  return page.locator('a[href^="#/history/"]');
}

function setRow(n: number, load: string, reps: number, rir: string): string {
  return historyCopy.detail.setRowLabel(n, load, reps, rir, 'normal');
}

/** Session menu -> Edit session: sets become buttons that open the Edit-set sheet. */
async function openEditMode(page: Page) {
  await openSessionMenuItem(page, recapCopy.menu.editSession);
  await expect(page.getByRole('button', { name: recapCopy.doneEditing })).toBeVisible();
}

async function openSessionMenuItem(page: Page, item: string) {
  await page.getByRole('button', { name: historyCopy.detail.menu }).tap();
  await page.getByRole('menuitem', { name: item }).tap();
}

/** The Edit-set sheet takes a moment to come to rest; nothing is tapped on it before that. */
async function sheetAtRest(page: Page) {
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
}

/** Names of the editor rows in list order. */
async function editorOrder(page: Page): Promise<string[]> {
  return page
    .locator('[data-editor-row]')
    .evaluateAll((rows) => rows.map((row) => row.querySelector('p')?.textContent ?? ''));
}

/**
 * Elements under `root` (and `root` itself) whose content is wider than their box, or that stick
 * out of the viewport. A single line cut with an ellipsis is deliberate (labels and names on rows,
 * headers and the last-session heading) and is only checked against the viewport. Visually hidden
 * text (a 1 px box) is skipped.
 */
async function overflowing(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const bad: string[] = [];
    const viewport = window.innerWidth;
    for (const node of [element, ...Array.from(element.querySelectorAll('*'))]) {
      if (!(node instanceof HTMLElement)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const style = getComputedStyle(node);
      const describe = `${node.tagName.toLowerCase()} "${(node.textContent ?? '').trim().slice(0, 40)}"`;
      if (rect.left < -1 || rect.right > viewport + 1) {
        bad.push(`${describe} sticks out of the viewport (${rect.left}..${rect.right})`);
        continue;
      }
      if (style.textOverflow === 'ellipsis') continue;
      if (node.scrollWidth > node.clientWidth + 1) {
        bad.push(`${describe} scrollWidth ${node.scrollWidth} > clientWidth ${node.clientWidth}`);
      }
    }
    if (document.documentElement.scrollWidth > viewport + 1) {
      bad.push(`page scrolls sideways (${document.documentElement.scrollWidth} > ${viewport})`);
    }
    return bad;
  });
}

async function height(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('element has no box');
  return box.height;
}

test("import, browse, edit a set: the edit is next time's prefill (HIST-01, HIST-02, SESS-04)", async ({
  page,
}) => {
  await page.goto('./');
  await importBackupFile(page, historyBackup());
  await openTrain(page);

  // Train: the last-session card, and the saved row with its last date and volume.
  await expect(
    page.getByText(historyCopy.last.heading(PULL_DATE, 'Pull'), { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: historyCopy.last.openLabel('Pull', PULL_DATE) }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: HISTORY_WORKOUT })).toBeVisible();
  await expect(
    page.getByText(workoutsCopy.list.metaLast(2, PULL_DATE, '2,480'), { exact: true }),
  ).toBeVisible();

  // History: newest first, each row with volume, working sets and duration.
  await openHistory(page);
  await expect(historyRows(page)).toHaveCount(2);
  await expect(historyRows(page).nth(0)).toContainText(PULL_DATE);
  await expect(historyRows(page).nth(0)).toContainText('Pull');
  await expect(historyRows(page).nth(1)).toContainText(PUSH_DATE);
  await expect(historyRows(page).nth(1)).toContainText('Push');
  await expect(
    page.getByText(historyCopy.list.rowFigures('2,480', 4, 58), { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(historyCopy.list.rowFigures('2,100', 3, 45), { exact: true }),
  ).toBeVisible();

  // The newest session: header, figures and every set as a button.
  await historyRows(page).nth(0).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  await expect(
    page.getByText(historyCopy.detail.meta(PULL_DATE, '18:00'), { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('group', { name: historyCopy.stats.volumeLabel('2,480') }),
  ).toBeVisible();
  // The recap is read-only: Edit session turns every set into a button.
  await openEditMode(page);
  await expect(page.getByRole('button', { name: setRow(1, '80', 8, '2') })).toBeVisible();

  // Edit set 1 of E2E Bench: one keyboard page step (2.5 kg) up on the kg wheel, 82.5 kg.
  await page.getByRole('button', { name: setRow(1, '80', 8, '2') }).tap();
  await sheetAtRest(page);
  const kgWheel = wheel(page, loggingCopy.wheelNames.kg);
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(80);
  await kgWheel.focus();
  await page.keyboard.press('PageUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(82.5);
  await page.getByRole('button', { name: historyCopy.editSet.save }).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);
  await expect(page.getByRole('button', { name: setRow(1, '82.5', 8, '2') })).toBeVisible();
  await expect(
    page.getByText(historyCopy.detail.announce.updated(1), { exact: true }),
  ).toBeAttached();
  // 660 + 640 + 1,200 = 2,500 kg, on the detail and in the list after Back.
  await expect(
    page.getByRole('group', { name: historyCopy.stats.volumeLabel('2,500') }),
  ).toBeVisible();
  // In edit mode the back arrow leaves edit mode first; Done editing does the same.
  await page.getByRole('button', { name: recapCopy.doneEditing }).tap();
  await expect(page.getByRole('button', { name: recapCopy.doneEditing })).toHaveCount(0);
  await page.getByRole('button', { name: historyCopy.detail.back }).tap();
  await expect(
    page.getByRole('heading', { level: 1, name: shellCopy.workouts.title }),
  ).toBeVisible();
  await expect(
    page.getByText(historyCopy.list.rowFigures('2,500', 4, 58), { exact: true }),
  ).toBeVisible();

  // A new improvised session with that exercise prefills from the edited set.
  await startSession(page, 'Pull', HISTORY_BENCH);
  await openLogSheet(page, 1);
  expect(await wheelValue(page, loggingCopy.wheelNames.kg)).toBe(82.5);
  expect(await wheelValue(page, loggingCopy.wheelNames.reps)).toBe(8);
  expect(await wheelValue(page, loggingCopy.wheelNames.rir)).toBe(2);
  await expect(
    page.getByText(loggingCopy.sheet.prefillLastTime(1, '82.5', 8, '2'), { exact: true }),
  ).toBeVisible();
});

test('delete a set and see the renumbering; save the session as a workout (HIST-02, TMPL-03)', async ({
  page,
}) => {
  await page.goto('./');
  await importBackupFile(page, historyBackup());
  await openTrain(page);
  await openHistory(page);
  await historyRows(page).nth(0).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();

  // Delete set 1 of E2E Row (60 kg x 10, RIR 2): the old set 2 becomes set 1.
  await openEditMode(page);
  await expect(page.getByRole('button', { name: setRow(2, '60', 10, '1') })).toBeVisible();
  await page.getByRole('button', { name: setRow(1, '60', 10, '2') }).tap();
  await sheetAtRest(page);
  await page.getByRole('button', { name: historyCopy.editSet.deleteLabel(1) }).tap();
  const confirm = page.getByRole('alertdialog');
  await expect(
    confirm.getByRole('heading', { name: historyCopy.dialogs.deleteSet.title(1) }),
  ).toBeVisible();
  await confirm.getByRole('button', { name: historyCopy.dialogs.deleteSet.confirm }).tap();
  await expect(page.getByRole('button', { name: setRow(1, '60', 10, '1') })).toBeVisible();
  await expect(page.getByRole('button', { name: setRow(1, '60', 10, '2') })).toHaveCount(0);
  await expect(page.getByRole('button', { name: setRow(2, '60', 10, '1') })).toHaveCount(0);
  await expect(page.getByText(historyCopy.detail.announce.deleted, { exact: true })).toBeAttached();
  // 1,280 + 600 = 1,880 kg, three sets.
  await expect(
    page.getByRole('group', { name: historyCopy.stats.volumeLabel('1,880') }),
  ).toBeVisible();
  await expect(page.getByRole('group', { name: historyCopy.stats.setsLabel(3) })).toBeVisible();

  // Save as workout: the name starts as the label; Save opens the new workout in the editor.
  await openSessionMenuItem(page, historyCopy.menu.saveAsWorkout);
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: historyCopy.saveAs.title })).toBeVisible();
  await expect(sheet.getByLabel(workoutsCopy.editor.nameLabel, { exact: true })).toHaveValue(
    'Pull',
  );
  await expect(
    sheet.getByText(historyCopy.saveAs.helper(2, 'Pull'), { exact: true }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: workoutsCopy.editor.save }).tap();
  await expect(page).toHaveURL(/#\/workouts\/[^/]+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: workoutsCopy.editor.titleEdit }),
  ).toBeVisible();
  expect(await editorOrder(page)).toEqual([HISTORY_BENCH, HISTORY_ROW]);

  // Train lists both workouts with the last session's date and its edited volume.
  await openTrain(page);
  await expect(page.getByRole('heading', { level: 3, name: HISTORY_WORKOUT })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'Pull', exact: true })).toBeVisible();
  await expect(
    page.getByText(workoutsCopy.list.metaLast(2, PULL_DATE, '1,880'), { exact: true }),
  ).toHaveCount(2);
});

// UI-SPEC backstops at 360 px: nothing overflows or is cut off. The fixture holds a 40-character
// label with 12 sets and 11,400 kg in 72 minutes, a workout with a 40-character name, and an
// active session whose Finish sheet offers a swap between two 40-character exercise names.
test('360 px: stats, last-session card, history row, Edit-set footer and Finish sheet fit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./');
  await importBackupFile(page, narrowHistoryBackup());
  await openTrain(page);

  // Train: the last-session card with its three figures, and the saved row.
  const lastCard = page.getByRole('link', { name: /^Open last session/ });
  await expect(lastCard).toBeVisible();
  await expect(lastCard.getByText('11,400', { exact: true })).toBeVisible();
  await expect(lastCard.getByText('1 h 12', { exact: true })).toBeVisible();
  expect(await overflowing(lastCard)).toEqual([]);
  const savedRow = page.getByRole('link', { name: workoutsCopy.list.editLabel(LONG_WORKOUT) });
  await expect(savedRow).toBeVisible();
  expect(await overflowing(savedRow.locator('xpath=..'))).toEqual([]);

  // History: the long-label row; its figures stay on one line.
  await openHistory(page);
  const row = page.getByRole('link', { name: new RegExp(LONG_LABEL) });
  await expect(row).toHaveCount(1);
  const figures = row.getByText(historyCopy.list.rowFigures('11,400', 12, 72), { exact: true });
  await expect(figures).toBeVisible();
  expect(await overflowing(row)).toEqual([]);
  expect(await height(figures)).toBeLessThan(24);

  // The detail: the stats row.
  await row.tap();
  await expect(page.getByRole('heading', { level: 1, name: LONG_LABEL })).toBeVisible();
  // Exact: the exercise card's 'Working volume 11,400 kg' group also contains this name.
  const stats = page.getByRole('group', {
    name: historyCopy.stats.volumeLabel('11,400'),
    exact: true,
  });
  await expect(stats).toBeVisible();
  await expect(
    page.getByRole('group', { name: historyCopy.stats.durationLabel('1 h 12 min') }),
  ).toBeVisible();
  expect(await overflowing(stats.locator('xpath=..'))).toEqual([]);

  // The Edit-set sheet in add mode on a card of 12 sets: 'Add set 13' stays on one line.
  await openEditMode(page);
  await page.getByRole('button', { name: historyCopy.detail.cardMenu }).tap();
  await page.getByRole('menuitem', { name: historyCopy.detail.addSet }).tap();
  await sheetAtRest(page);
  const editSheet = page.getByRole('dialog');
  const addButton = editSheet.getByRole('button', { name: historyCopy.editSet.add(13) });
  const closeButton = editSheet.getByRole('button', { name: historyCopy.editSet.close });
  await expect(addButton).toBeVisible();
  expect(await overflowing(editSheet)).toEqual([]);
  const addHeight = await height(addButton);
  expect(addHeight).toBeLessThanOrEqual(57);
  expect(Math.abs(addHeight - (await height(closeButton)))).toBeLessThanOrEqual(1);
  await closeButton.tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // The Finish sheet of the active session: 'Replace {old} with {new}' with two 40-character names.
  await page.goto('./#/session');
  await expect(page.getByRole('heading', { level: 1, name: 'Legs' })).toBeVisible();
  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const finishSheet = page.getByRole('dialog');
  await expect(finishSheet).toBeVisible();
  await expect(
    finishSheet.getByText(sessionCopy.finishSheet.swapped(LONG_SOURCE_NAME, LONG_TARGET_NAME), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    finishSheet.getByText(sessionCopy.finishSheet.updateHeading(LONG_WORKOUT)),
  ).toBeVisible();
  await page.waitForTimeout(400);
  expect(await overflowing(finishSheet)).toEqual([]);
  await expect(
    finishSheet.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
  ).toBeVisible();
});

import { expect, type Locator, type Page, test } from '@playwright/test';
import { exercisesCopy } from '../src/ui/copy/exercises';
import { historyCopy } from '../src/ui/copy/history';
import { loggingCopy } from '../src/ui/copy/logging';
import { recapCopy } from '../src/ui/copy/recap';
import { sessionCopy } from '../src/ui/copy/session';
import { shellCopy } from '../src/ui/copy/shell';
import { workoutsCopy } from '../src/ui/copy/workouts';
import { openLogSheet, sheetLogButton, wheel } from './phase3-data';

// Saved workouts in a production build in a touch-emulated mobile browser (TMPL-01, TMPL-02,
// SESS-03, SESS-09, SESS-13, D-04): create a workout from Train, start it, reorder the session,
// change it and finish with exactly the switched-on change applied to the saved workout; edit and
// delete a workout while its finished session stays in History. Every test starts in a fresh
// context, so each one builds its own workout through the editor.

const BENCH = 'Barbell Bench Press';
const ROW = 'Barbell Row';
const SQUAT = 'Barbell Full Squat';
const DEADLIFT = 'Barbell Deadlift';
const WORKOUT = 'E2E Push';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function openTrain(page: Page) {
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
}

/** The search sheet: type the full name, tap the first result that starts with it. */
async function pickExercise(page: Page, name: string) {
  const search = page.getByRole('textbox', { name: sessionCopy.start.exerciseField });
  await search.fill(name);
  await page
    .getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) })
    .first()
    .tap();
  // The sheet leaves the DOM once it has closed.
  await expect(search).toHaveCount(0);
}

/** Editor: Add exercise, pick, and wait until the row is listed. */
async function addExercise(page: Page, name: string) {
  await page.getByRole('button', { name: workoutsCopy.editor.addExercise }).tap();
  await pickExercise(page, name);
  await expect(page.getByRole('button', { name: sessionCopy.reorder.moveUp(name) })).toBeVisible();
}

/** Names of the editor rows in list order. */
async function editorOrder(page: Page): Promise<string[]> {
  return page
    .locator('[data-editor-row]')
    .evaluateAll((rows) => rows.map((row) => row.querySelector('p')?.textContent ?? ''));
}

/** Train -> New workout -> name and exercises -> Save; ends on Train. */
async function createWorkout(page: Page, name: string, exercises: readonly string[]) {
  await openTrain(page);
  await page.getByRole('link', { name: workoutsCopy.list.newButton }).tap();
  await expect(page).toHaveURL(/#\/workouts\/new$/);
  await page.getByLabel(workoutsCopy.editor.nameLabel, { exact: true }).fill(name);
  for (const exercise of exercises) {
    await addExercise(page, exercise);
  }
  expect(await editorOrder(page)).toEqual([...exercises]);
  await page.getByRole('button', { name: workoutsCopy.editor.save }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name })).toBeVisible();
}

/** The session cards in order: the expanded card's heading, a collapsed card's first line. */
async function cardOrder(page: Page): Promise<string[]> {
  return page
    .locator('main > div')
    .evaluateAll((boxes) =>
      boxes.map(
        (box) => box.querySelector('h2')?.textContent ?? box.querySelector('p')?.textContent ?? '',
      ),
    );
}

/** Expands the card of `name` when it is collapsed. */
async function expandCard(page: Page, name: string) {
  const collapsed = page.locator('button[aria-expanded="false"]').filter({ hasText: name });
  if ((await collapsed.count()) > 0) {
    await collapsed.first().tap();
  }
  await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
}

/** Logs the prefilled first set of the card of `name`. */
async function logFirstSet(page: Page, name: string) {
  await expandCard(page, name);
  await openLogSheet(page, 1);
  await sheetLogButton(page).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);
  await expect(page.getByRole('listitem')).toHaveCount(1);
}

async function startWorkout(page: Page, name: string) {
  await page.getByRole('button', { name: workoutsCopy.list.startLabel(name) }).tap();
  await expect(page).toHaveURL(/#\/session$/);
}

async function openSessionMenuItem(page: Page, item: string) {
  await page.getByRole('button', { name: sessionCopy.header.menu }).tap();
  await page.getByRole('menuitem', { name: item }).tap();
}

/** Reorder sheet: one Move up tap per step, each waited for through its announcement. */
async function moveUpInSheet(page: Page, name: string, toPosition: number, total: number) {
  await page.getByRole('button', { name: sessionCopy.reorder.moveUp(name) }).tap();
  await expect(
    page.getByText(sessionCopy.reorder.moved(name, toPosition, total), { exact: true }),
  ).toBeAttached();
}

/** Opens the Finish sheet of a session that started from a saved workout and changed. */
async function openFinishSheet(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText(sessionCopy.finishSheet.updateHeading(WORKOUT))).toBeVisible();
  return sheet;
}

function switchOf(sheet: Locator, label: string): Locator {
  return sheet.getByRole('checkbox', { name: label });
}

async function turnOn(sheet: Locator, label: string) {
  // The checkbox itself is visually hidden: its label is the touch target.
  await sheet.getByText(label, { exact: true }).tap();
  await expect(switchOf(sheet, label)).toBeChecked();
}

/** Confirm Finish: the recap of the session opens, and Done returns to Train. */
async function confirmFinishInSheet(page: Page, sheet: Locator) {
  await sheet.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await page.getByRole('button', { name: recapCopy.done, exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
}

async function openWorkoutEditor(page: Page, name: string) {
  await page.getByRole('link', { name: workoutsCopy.list.editLabel(name) }).tap();
  await expect(page).toHaveURL(/#\/workouts\/[^/]+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: workoutsCopy.editor.titleEdit }),
  ).toBeVisible();
}

test('create a workout, start it, reorder, finish with only the order switched on (TMPL-01, SESS-03, SESS-13)', async ({
  page,
}) => {
  await createWorkout(page, WORKOUT, [BENCH, ROW, SQUAT]);
  await expect(page.getByText(workoutsCopy.list.metaNever(3), { exact: true })).toBeVisible();

  // Start: the cards follow the saved order and the first one is open.
  await startWorkout(page, WORKOUT);
  await expect(page.getByRole('heading', { level: 1, name: WORKOUT })).toBeVisible();
  expect(await cardOrder(page)).toEqual([BENCH, ROW, SQUAT]);
  await expect(page.getByRole('heading', { level: 2, name: BENCH })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(1);

  // One set on each card.
  await logFirstSet(page, BENCH);
  await logFirstSet(page, ROW);
  await logFirstSet(page, SQUAT);

  // Reorder: the last card goes to the top (two moves).
  await openSessionMenuItem(page, sessionCopy.reorder.menuItem);
  await expect(
    page.getByRole('heading', { level: 2, name: sessionCopy.reorder.title }),
  ).toBeVisible();
  await moveUpInSheet(page, SQUAT, 2, 3);
  await moveUpInSheet(page, SQUAT, 1, 3);
  await page.getByRole('button', { name: sessionCopy.reorder.done }).tap();
  await expect(
    page.getByRole('heading', { level: 2, name: sessionCopy.reorder.title }),
  ).toHaveCount(0);
  expect(await cardOrder(page)).toEqual([SQUAT, BENCH, ROW]);

  // Finish: the sheet offers the order change, off; turn it on and finish.
  const sheet = await openFinishSheet(page);
  await expect(sheet.getByRole('checkbox')).toHaveCount(1);
  await expect(switchOf(sheet, sessionCopy.finishSheet.reordered)).not.toBeChecked();
  await expect(sheet.getByText(sessionCopy.finishSheet.countNone(WORKOUT))).toBeVisible();
  await turnOn(sheet, sessionCopy.finishSheet.reordered);
  await expect(sheet.getByText(sessionCopy.finishSheet.countSome(1, 1, WORKOUT))).toBeVisible();
  await confirmFinishInSheet(page, sheet);

  // The saved workout now follows the session.
  await expect(page.getByRole('heading', { level: 3, name: WORKOUT })).toBeVisible();
  await openWorkoutEditor(page, WORKOUT);
  expect(await editorOrder(page)).toEqual([SQUAT, BENCH, ROW]);
});

test('an unswitched change is never applied: only the order is saved, the removed exercise stays (SESS-09, SESS-13)', async ({
  page,
}) => {
  await createWorkout(page, WORKOUT, [BENCH, ROW, SQUAT]);
  await startWorkout(page, WORKOUT);
  expect(await cardOrder(page)).toEqual([BENCH, ROW, SQUAT]);

  // Remove the second card: it has no sets, so it goes at once, without a dialog.
  await expandCard(page, ROW);
  await page.getByRole('button', { name: sessionCopy.card.menu }).tap();
  await page.getByRole('menuitem', { name: sessionCopy.card.remove }).tap();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect.poll(() => cardOrder(page)).toEqual([BENCH, SQUAT]);

  // Move the last remaining card up.
  await openSessionMenuItem(page, sessionCopy.reorder.menuItem);
  await moveUpInSheet(page, SQUAT, 1, 2);
  await page.getByRole('button', { name: sessionCopy.reorder.done }).tap();
  await expect(
    page.getByRole('heading', { level: 2, name: sessionCopy.reorder.title }),
  ).toHaveCount(0);
  expect(await cardOrder(page)).toEqual([SQUAT, BENCH]);

  // A set on each remaining card.
  await logFirstSet(page, SQUAT);
  await logFirstSet(page, BENCH);

  // Finish: the removal and the order change are both offered, both off. Only the order is
  // switched on.
  const sheet = await openFinishSheet(page);
  const removed = sessionCopy.finishSheet.removed(ROW);
  await expect(sheet.getByRole('checkbox')).toHaveCount(2);
  await expect(switchOf(sheet, removed)).not.toBeChecked();
  await expect(switchOf(sheet, sessionCopy.finishSheet.reordered)).not.toBeChecked();
  await turnOn(sheet, sessionCopy.finishSheet.reordered);
  await expect(switchOf(sheet, removed)).not.toBeChecked();
  await expect(sheet.getByText(sessionCopy.finishSheet.countSome(1, 2, WORKOUT))).toBeVisible();
  await confirmFinishInSheet(page, sheet);

  // All three exercises are still in the workout; the two that stayed follow the session order and
  // the removed one keeps its place after the exercise it followed.
  await openWorkoutEditor(page, WORKOUT);
  expect(await editorOrder(page)).toEqual([SQUAT, BENCH, ROW]);
});

test('edit a workout, delete it with the confirmation; its session stays in History (TMPL-02, D-04)', async ({
  page,
}) => {
  await createWorkout(page, WORKOUT, [BENCH, ROW, SQUAT]);

  // One finished session of the workout: a set on the first card, plain Finish dialog.
  await startWorkout(page, WORKOUT);
  await logFirstSet(page, BENCH);
  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await page.getByRole('button', { name: recapCopy.done, exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByText(/^3 exercises · last /)).toBeVisible();

  // Edit: rename, move one down, remove one, add one. The listed exercises carry the tag.
  await openWorkoutEditor(page, WORKOUT);
  expect(await editorOrder(page)).toEqual([BENCH, ROW, SQUAT]);
  await page.getByLabel(workoutsCopy.editor.nameLabel, { exact: true }).fill('E2E Push A');
  await page.getByRole('button', { name: sessionCopy.reorder.moveDown(BENCH) }).tap();
  await page.getByRole('button', { name: workoutsCopy.editor.remove(SQUAT) }).tap();
  expect(await editorOrder(page)).toEqual([ROW, BENCH]);

  await page.getByRole('button', { name: workoutsCopy.editor.addExercise }).tap();
  const search = page.getByRole('textbox', { name: sessionCopy.start.exerciseField });
  await search.fill(ROW);
  await expect(page.getByText(workoutsCopy.editor.inWorkout, { exact: true })).toBeVisible();
  await expect(page.getByText(exercisesCopy.search.inSession, { exact: true })).toHaveCount(0);
  await search.fill(DEADLIFT);
  await page
    .getByRole('button', { name: new RegExp(`^${escapeRegExp(DEADLIFT)}`) })
    .first()
    .tap();
  await expect(search).toHaveCount(0);
  expect(await editorOrder(page)).toEqual([ROW, BENCH, DEADLIFT]);

  await page.getByRole('button', { name: workoutsCopy.editor.save }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'E2E Push A' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: WORKOUT, exact: true })).toHaveCount(0);

  // The saved order is the edited one.
  await openWorkoutEditor(page, 'E2E Push A');
  expect(await editorOrder(page)).toEqual([ROW, BENCH, DEADLIFT]);

  // Delete: the menu, then the confirmation.
  await page.getByRole('button', { name: workoutsCopy.editor.menu }).tap();
  await page.getByRole('menuitem', { name: workoutsCopy.editor.deleteWorkout.menuItem }).tap();
  const confirm = page.getByRole('alertdialog');
  await expect(
    confirm.getByRole('heading', { name: workoutsCopy.editor.deleteWorkout.title('E2E Push A') }),
  ).toBeVisible();
  await confirm.getByRole('button', { name: workoutsCopy.editor.deleteWorkout.confirm }).tap();

  // Delete returns to the Saved list, which is empty now. Train lists nothing either.
  await expect(page.getByText(workoutsCopy.list.emptyHeading)).toBeVisible();
  const nav = page.getByRole('navigation', { name: shellCopy.nav.label });
  await nav.getByRole('link', { name: shellCopy.nav.train }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByText(workoutsCopy.list.emptyHeading)).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'E2E Push A' })).toHaveCount(0);

  // The finished session stays in History: Workouts, then the History segment.
  await nav.getByRole('link', { name: shellCopy.nav.workouts }).tap();
  await page
    .getByRole('radiogroup', { name: workoutsCopy.segments.label })
    .getByText(workoutsCopy.segments.history, { exact: true })
    .tap();
  await expect(page).toHaveURL(/#\/history$/);
  const row = page.getByRole('link', { name: new RegExp(WORKOUT) });
  await expect(row).toHaveCount(1);
  await row.tap();
  await expect(page.getByRole('heading', { level: 1, name: WORKOUT })).toBeVisible();
  // The recap: the exercise card heading is a level 3; the 'Tap a set to edit it.' hint belongs to
  // edit mode only.
  await expect(page.getByRole('heading', { level: 3, name: BENCH })).toBeVisible();
  await expect(page.getByText(historyCopy.detail.hint)).toHaveCount(0);
});

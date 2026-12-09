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
  sheetLogButton,
  startSession,
  wheel,
  wheelValue,
} from './phase3-data';
import { HISTORY_BENCH, historyBackup, recapNarrowBackup } from './phase4-data';
import { documentScrollWidth, overflowing } from './phase5-data';

// The workout recap in a production build in a touch-emulated mobile browser (SESS-12, HIST-02,
// phase 6 success criteria 1 and 2): Finish opens the just-finished recap and Done returns to
// Train; History opens the same recap, Edit session edits a set and Done editing shows the edited
// figures at once. The third test holds the three 06-UI-SPEC 360 px backstops. The fixtures are
// imported through Settings, so the real validation and import path run.

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: E2E_NOW });
});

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

/** Session menu -> Edit session, then waits for the edit-mode header. */
async function openEditMode(page: Page) {
  await page.getByRole('button', { name: historyCopy.detail.menu }).tap();
  await page.getByRole('menuitem', { name: recapCopy.menu.editSession }).tap();
  await expect(page.getByRole('button', { name: recapCopy.doneEditing })).toBeVisible();
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (found === null) throw new Error('element has no box');
  return found;
}

test('Finish opens the recap and Done returns to Train (SC-1, D-12, D-13)', async ({ page }) => {
  await page.goto('./');
  await importBackupFile(page, historyBackup());
  await startSession(page, 'Pull', HISTORY_BENCH);
  await openLogSheet(page, 1);
  await sheetLogButton(page).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);

  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();

  // The recap of the session just finished, with the footer Done.
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: new RegExp(`^${recapCopy.comparison.linkLabel('Pull', '')}`) }),
  ).toBeVisible();
  const done = page.getByRole('button', { name: recapCopy.done, exact: true });
  await expect(done).toBeVisible();

  await done.tap();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
});

test('History opens the same recap; Edit session edits it (SC-2, D-10, D-14)', async ({ page }) => {
  await page.goto('./');
  await importBackupFile(page, historyBackup());
  await page.goto('./#/');
  await openHistory(page);
  await page.locator('a[href^="#/history/"]').first().tap();

  // The same recap, without the footer Done.
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  await expect(
    page.getByRole('group', { name: historyCopy.stats.volumeLabel('2,480') }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: recapCopy.done, exact: true })).toHaveCount(0);

  // Edit session: set 1 of E2E Bench, one keyboard page step (2.5 kg) up on the kg wheel.
  await openEditMode(page);
  await page
    .getByRole('button', { name: historyCopy.detail.setRowLabel(1, '80', 8, '2', 'normal') })
    .tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(80);
  await wheel(page, loggingCopy.wheelNames.kg).focus();
  await page.keyboard.press('PageUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.kg)).toBe(82.5);
  await page.getByRole('button', { name: historyCopy.editSet.save }).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);

  // Done editing: the recap shows the edited figures at once (660 + 640 + 1,200 = 2,500 kg).
  await page.getByRole('button', { name: recapCopy.doneEditing }).tap();
  await expect(
    page.getByRole('group', { name: historyCopy.stats.volumeLabel('2,500') }),
  ).toBeVisible();
  await expect(page.getByRole('group', { name: /^Set 1: 82\.5 kg × 8/ }).first()).toBeVisible();
});

test('360 px: exercise figures, both record tags and the edit-mode header fit (backstops)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./');
  await importBackupFile(page, recapNarrowBackup());
  await page.goto('./#/');
  await openHistory(page);
  // Newest first: session B (3 Dec).
  await page.locator('a[href^="#/history/"]').first().tap();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // (a) The exercise figure cell: '12,345' with '+1,240' stays inside its cell and its card.
  const volume = page.getByRole('group', {
    name: /^Working volume 12,345 kg, 1,240 more than/,
  });
  await expect(volume).toBeVisible();
  const card = volume.locator('xpath=ancestor::section[1]');
  expect(await overflowing(card)).toEqual([]);
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(360);

  // (b) A set row with both record tags: the tags sit inside the card, nothing is clipped.
  const taggedSet = page.getByRole('group', {
    name: 'Set 12: 134.5 kg × 10, RIR 0, best e1RM, heaviest set',
  });
  await taggedSet.scrollIntoViewIfNeeded();
  await expect(taggedSet).toBeVisible();
  const best = taggedSet.getByText(recapCopy.tags.bestE1rm, { exact: true });
  const heaviest = taggedSet.getByText(recapCopy.tags.heaviest, { exact: true });
  await expect(best).toBeVisible();
  await expect(heaviest).toBeVisible();
  const cardBox = await box(card);
  for (const tag of [best, heaviest]) {
    const tagBox = await box(tag);
    expect(tagBox.x).toBeGreaterThanOrEqual(cardBox.x);
    expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
    expect(tagBox.y).toBeGreaterThanOrEqual(cardBox.y);
    expect(tagBox.y + tagBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height);
  }
  expect(await overflowing(card)).toEqual([]);
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(360);

  // (c) Edit mode with a 40-character label: the label is cut to one line, no button wraps.
  await page.getByRole('main').evaluate((element) => {
    element.scrollTop = 0;
  });
  await openEditMode(page);
  const header = page.locator('header').first();
  const title = header.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  expect(await overflowing(header)).toEqual([]);
  const clamped = await title.evaluate(
    (element) =>
      element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
  );
  expect(clamped).toBe(true);
  expect((await box(title)).height).toBeLessThan(32);
  expect(
    (await box(page.getByRole('button', { name: recapCopy.doneEditing }))).height,
  ).toBeLessThanOrEqual(56);
  expect(
    (await box(page.getByRole('button', { name: historyCopy.detail.menu }))).height,
  ).toBeLessThanOrEqual(56);
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(360);
});

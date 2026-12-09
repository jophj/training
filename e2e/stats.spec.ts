import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  HARD_SET_MAX_RIR_HALVES_DEFAULT,
  WEEKLY_SESSION_TARGET_DEFAULT,
} from '../src/db/settingsRepo';
import { attendance } from '../src/domain/stats/attendance';
import { avgRir } from '../src/domain/stats/avgRir';
import { formatTenths } from '../src/domain/stats/e1rm';
import { e1rmLifts } from '../src/domain/stats/e1rmLifts';
import { muscleFigures } from '../src/domain/stats/hardSets';
import { formatSignedPercent } from '../src/domain/stats/rounding';
import { weeklyVolume } from '../src/domain/stats/weeklyVolume';
import { formatKg, formatRir } from '../src/domain/units';
import { exerciseHistoryCopy } from '../src/ui/copy/exerciseHistory';
import { historyCopy } from '../src/ui/copy/history';
import { loggingCopy } from '../src/ui/copy/logging';
import { muscleGroupLabel } from '../src/ui/copy/muscleGroups';
import { recapCopy } from '../src/ui/copy/recap';
import { sessionCopy } from '../src/ui/copy/session';
import { settingsCopy } from '../src/ui/copy/settings';
import { shellCopy } from '../src/ui/copy/shell';
import { formatSetText, statsCopy } from '../src/ui/copy/stats';
import { formatLoad, formatVolumeKg } from '../src/ui/copy/volume';
import {
  importBackupFile,
  openLogSheet,
  sheetLogButton,
  startSession,
  wheel,
  wheelValue,
} from './phase3-data';
import {
  BENCH_ID,
  BENCH_NAME,
  documentScrollWidth,
  finishSession,
  overflowing,
  PHASE5_NOW,
  PULLUP_ID,
  PULLUP_NAME,
  ROW_ID,
  ROW_NAME,
  type SetSeed,
  sessionIdOf,
  sessionsWithExercise,
  statsBackup,
  statsBaseOf,
  statsFixture,
  withEditedSet,
  withLoggedSessions,
  withoutSession,
} from './phase5-data';

// Stats in a production build in a touch-emulated mobile browser, with the clock pinned to
// Wednesday 9 Dec 2026 18:00 and the zone to Europe/Rome (STAT-01 to STAT-08). The history is
// imported through Settings, so the real validation and import path run. Every expected figure is
// computed from the same fixture with the domain functions. The weekly figures also sit in hidden
// data tables, so the text queries below target visible elements (a `p`, a named group or link).

test.use({ timezoneId: 'Europe/Rome' });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: PHASE5_NOW });
});

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A paragraph whose whole text is `text`: never the same figure inside a hidden table cell. */
function paragraph(card: Locator, text: string): Locator {
  return card.locator('p').filter({ hasText: new RegExp(`^${escapeRegExp(text)}$`) });
}

function card(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true });
}

async function openStats(page: Page): Promise<void> {
  await page.goto('./#/stats');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.stats.title })).toBeVisible();
  await expect(card(page, statsCopy.weeklyVolume.title)).toBeVisible();
}

test('import a 9-week history and read every Stats card (STAT-01 to STAT-07)', async ({ page }) => {
  const data = statsFixture();
  const base = statsBaseOf(data, '12w');
  const target = WEEKLY_SESSION_TARGET_DEFAULT;
  const threshold = HARD_SET_MAX_RIR_HALVES_DEFAULT;

  await page.goto('./');
  await importBackupFile(page, statsBackup(data));
  await openStats(page);

  // Weekly volume: the headline, the change against the 12w average and the readout (STAT-01).
  const volume = weeklyVolume(base);
  if (volume.averageKg === null) throw new Error('the fixture has complete weeks');
  const weekly = card(page, statsCopy.weeklyVolume.title);
  await expect(paragraph(weekly, formatVolumeKg(volume.currentKg))).toBeVisible();
  await expect(
    weekly.getByText(formatSignedPercent(volume.changePct), { exact: true }),
  ).toBeVisible();
  await expect(
    weekly.getByText(statsCopy.weeklyVolume.vsAvg(statsCopy.range.short['12w']).trim(), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    weekly.getByText(
      statsCopy.weeklyVolume.readoutAvg(volume.completeWeekCount, formatVolumeKg(volume.averageKg)),
      { exact: true },
    ),
  ).toBeVisible();

  // Estimated 1RM: every eligible lift in the order the fold gives, the first row in full (STAT-02).
  const lifts = e1rmLifts(base);
  const first = lifts[0];
  if (first === undefined) throw new Error('the fixture has e1RM-eligible lifts');
  const e1rm = card(page, statsCopy.e1rm.title);
  const links = e1rm.getByRole('link');
  await expect(links).toHaveCount(lifts.length);
  for (const [position, lift] of lifts.entries()) {
    await expect(links.nth(position)).toHaveAttribute(
      'aria-label',
      statsCopy.e1rm.openHistory(lift.exercise?.name ?? ''),
    );
  }
  const bestSet = first.best.top.set;
  const firstRow = links.first();
  await expect(firstRow).toContainText(formatTenths(first.latest.top.tenths));
  await expect(firstRow).toContainText(
    statsCopy.e1rm.best(
      formatSetText(
        formatLoad(first.loadType, bestSet.weightCentikg),
        bestSet.reps,
        formatRir(bestSet.rirHalves),
      ),
    ),
  );

  // Per muscle group: Chest and Back, hard sets then volume (STAT-03, STAT-05).
  const muscle = card(page, statsCopy.muscle.title);
  const figures = muscleFigures(base, threshold);
  await expect(
    muscle.getByRole('button', { name: settingsCopy.stats.thresholdName(formatRir(threshold)) }),
  ).toHaveText(settingsCopy.stats.thresholdValue(formatRir(threshold)));
  const segments = muscle.getByRole('radiogroup', { name: statsCopy.muscle.segmentGroup });
  for (const group of ['chest', 'back'] as const) {
    const row = figures.rows.find((entry) => entry.group === group);
    if (row === undefined || row.hardTenths === null) throw new Error(`no ${group} figure`);
    await expect(
      muscle.getByRole('group', {
        name: new RegExp(
          `^${escapeRegExp(`${muscleGroupLabel(group)}: ${formatTenths(row.hardTenths)} hard sets per week`)}`,
        ),
      }),
    ).toBeVisible();
  }
  await segments.getByText(statsCopy.muscle.volume, { exact: true }).tap();
  for (const group of ['chest', 'back'] as const) {
    const row = figures.rows.find((entry) => entry.group === group);
    if (row === undefined || row.volumeKg === null) throw new Error(`no ${group} figure`);
    await expect(
      muscle.getByRole('group', {
        name: new RegExp(
          `^${escapeRegExp(`${muscleGroupLabel(group)}: ${formatVolumeKg(row.volumeKg)} kg per week`)}`,
        ),
      }),
    ).toBeVisible();
  }
  await segments.getByText(statsCopy.muscle.hardSets, { exact: true }).tap();

  // Average RIR per session: the headline and its comparison line (STAT-06).
  const rir = avgRir(base);
  if (rir.headlineTenths === null) throw new Error('the fixture has sessions with working sets');
  const rirCard = card(page, statsCopy.avgRir.title);
  const short = statsCopy.range.short['12w'];
  await expect(paragraph(rirCard, formatTenths(rir.headlineTenths))).toBeVisible();
  await expect(
    paragraph(
      rirCard,
      rir.previousTenths === null
        ? statsCopy.avgRir.avgOnly(short)
        : statsCopy.avgRir.compare(short, formatTenths(rir.previousTenths)),
    ),
  ).toBeVisible();
  await expect(
    rirCard.getByText(statsCopy.avgRir.sessions(rir.points.length), { exact: true }),
  ).toBeVisible();

  // Attendance: the three figures, this week and the calendar (STAT-07, STAT-08).
  const att = attendance(base, target);
  if (att.perWeekTenths === null || att.atTarget === null || att.longestGap === null) {
    throw new Error('the fixture has complete weeks');
  }
  const attendanceCard = card(page, statsCopy.attendance.title);
  const perWeek = attendanceCard.getByRole('group', {
    name: statsCopy.attendance.perWeekName(formatTenths(att.perWeekTenths)),
    exact: true,
  });
  await expect(perWeek).toContainText(formatTenths(att.perWeekTenths));
  const atTarget = attendanceCard.getByRole('group', {
    name: statsCopy.attendance.atTargetName(att.atTarget.k, att.atTarget.n),
    exact: true,
  });
  await expect(atTarget).toContainText(`${att.atTarget.k} of ${att.atTarget.n}`);
  const gap = attendanceCard.getByRole('group', {
    name: statsCopy.attendance.gapName(att.longestGap),
    exact: true,
  });
  await expect(gap).toContainText(statsCopy.attendance.gapValue(att.longestGap));
  await expect(
    paragraph(attendanceCard, statsCopy.attendance.thisWeekValue(att.thisWeekCount, target)),
  ).toBeVisible();
  await expect(
    attendanceCard.getByRole('img', { name: statsCopy.attendance.calendarName(att.trainedDays) }),
  ).toBeVisible();
  // The current week's Monday session is filled; today (Wednesday) has no session yet.
  await expect(page.locator('[data-date="2026-12-07"]')).toHaveAttribute('data-state', 'trained');
  const today = page.locator('[data-today="true"]');
  await expect(today).toHaveCount(1);
  await expect(today).toHaveAttribute('data-date', '2026-12-09');
  await expect(today).toHaveAttribute('data-state', 'rest');
});

/** Open the Log sheet of set 1, read the wheels, log it, and return what was logged. */
async function logFirstSet(page: Page): Promise<SetSeed> {
  await openLogSheet(page, 1);
  const seed: SetSeed = {
    kg: await wheelValue(page, loggingCopy.wheelNames.kg),
    reps: await wheelValue(page, loggingCopy.wheelNames.reps),
    rir: await wheelValue(page, loggingCopy.wheelNames.rir),
  };
  await sheetLogButton(page).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toHaveCount(0);
  // The card now offers the next set: the first one is on the session.
  await expect(page.getByRole('button', { name: sessionCopy.card.logSet(2) })).toBeVisible();
  return seed;
}

test('two sessions logged on one day fill one cell and raise this week; an open third counts nowhere (STAT-07, STAT-08)', async ({
  page,
}) => {
  const data = statsFixture();
  const target = WEEKLY_SESSION_TARGET_DEFAULT;
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));

  // The first session, then the second on the same day: each finished through the Finish dialog.
  await startSession(page, 'Push', BENCH_NAME);
  const firstLogged = await logFirstSet(page);
  await finishSession(page);
  await startSession(page, 'Push', BENCH_NAME);
  const secondLogged = await logFirstSet(page);
  await finishSession(page);
  const logged: SetSeed[] = [firstLogged, secondLogged];
  // The third session stays open with a set logged: it is not a finished session.
  await startSession(page, 'Push', BENCH_NAME);
  await logFirstSet(page);

  await openStats(page);
  const before = attendance(statsBaseOf(data, '12w'), target);
  const base = statsBaseOf(withLoggedSessions(data, logged), '12w');
  const att = attendance(base, target);
  expect(att.thisWeekCount).toBe(before.thisWeekCount + 2);
  expect(att.trainedDays).toBe(before.trainedDays + 1);

  const attendanceCard = card(page, statsCopy.attendance.title);
  await expect(
    paragraph(attendanceCard, statsCopy.attendance.thisWeekValue(att.thisWeekCount, target)),
  ).toBeVisible();
  const today = page.locator('[data-today="true"]');
  await expect(today).toHaveCount(1);
  await expect(today).toHaveAttribute('data-date', '2026-12-09');
  await expect(today).toHaveAttribute('data-state', 'trained');
  await expect(page.locator('[data-state="trained"]')).toHaveCount(att.trainedDays);

  const volume = weeklyVolume(base);
  expect(volume.currentKg).toBeGreaterThan(weeklyVolume(statsBaseOf(data, '12w')).currentKg);
  await expect(
    paragraph(card(page, statsCopy.weeklyVolume.title), formatVolumeKg(volume.currentKg)),
  ).toBeVisible();
});

test('the threshold from the muscle card and the target from Settings update the figures at once (STAT-04, STAT-08)', async ({
  page,
}) => {
  const data = statsFixture();
  const base = statsBaseOf(data, '12w');
  const threshold = HARD_SET_MAX_RIR_HALVES_DEFAULT;
  const target = WEEKLY_SESSION_TARGET_DEFAULT;
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));
  await openStats(page);

  // Threshold: RIR 3 to RIR 3.5 from the caption button of the muscle card.
  const muscle = card(page, statsCopy.muscle.title);
  await muscle
    .getByRole('button', { name: settingsCopy.stats.thresholdName(formatRir(threshold)) })
    .tap();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(400);
  await sheet.getByRole('button', { name: settingsCopy.stats.thresholdSheet.raise }).tap();
  await sheet.getByRole('button', { name: settingsCopy.stats.thresholdSheet.save }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const raised = threshold + 1;
  expect(formatRir(raised)).toBe('3.5');
  await expect(
    muscle.getByRole('button', { name: settingsCopy.stats.thresholdName(formatRir(raised)) }),
  ).toHaveText(settingsCopy.stats.thresholdValue(formatRir(raised)));

  const before = muscleFigures(base, threshold).rows.find((entry) => entry.group === 'chest');
  const after = muscleFigures(base, raised).rows.find((entry) => entry.group === 'chest');
  if (before?.hardTenths == null || after?.hardTenths == null) throw new Error('no chest figure');
  expect(after.hardTenths).toBeGreaterThan(before.hardTenths);
  await expect(
    muscle.getByRole('group', {
      name: new RegExp(
        `^${escapeRegExp(`Chest: ${formatTenths(after.hardTenths)} hard sets per week`)}`,
      ),
    }),
  ).toBeVisible();

  // Target: 3 to 4 from the Settings row, then back on Stats.
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: settingsCopy.title })).toBeVisible();
  await page.getByRole('button', { name: settingsCopy.stats.targetName(target) }).tap();
  const targetSheet = page.getByRole('dialog');
  await expect(targetSheet).toBeVisible();
  await page.waitForTimeout(400);
  await targetSheet.getByRole('button', { name: settingsCopy.stats.targetSheet.raise }).tap();
  await targetSheet.getByRole('button', { name: settingsCopy.stats.targetSheet.save }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: settingsCopy.stats.targetName(target + 1) }),
  ).toHaveText(settingsCopy.stats.targetValue(target + 1));

  await openStats(page);
  const att = attendance(base, target + 1);
  if (att.atTarget === null) throw new Error('the fixture has complete weeks');
  expect(att.atTarget.k).not.toBe(attendance(base, target).atTarget?.k);
  const attendanceCard = card(page, statsCopy.attendance.title);
  await expect(
    paragraph(attendanceCard, statsCopy.attendance.thisWeekValue(att.thisWeekCount, target + 1)),
  ).toBeVisible();
  await expect(
    attendanceCard.getByRole('group', {
      name: statsCopy.attendance.atTargetName(att.atTarget.k, att.atTarget.n),
      exact: true,
    }),
  ).toContainText(`${att.atTarget.k} of ${att.atTarget.n}`);
  await expect(
    attendanceCard.getByRole('button', { name: settingsCopy.stats.targetName(target + 1) }),
  ).toHaveText(statsCopy.attendance.targetButton(target + 1));
  // The threshold survived the trip through Settings.
  await expect(
    card(page, statsCopy.muscle.title).getByRole('button', {
      name: settingsCopy.stats.thresholdName(formatRir(raised)),
    }),
  ).toBeVisible();
});

test('editing a set and deleting a session in History change Stats and the exercise page (success criterion 5)', async ({
  page,
}) => {
  const data = statsFixture();
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));

  // Edit set 1 of the newest session: one more rep on the Row set that is its top set.
  const editedSessionId = sessionIdOf('2026-12-07');
  const editedSetId = `${editedSessionId}-x0-s0`;
  const original = data.sets.find((entry) => entry.id === editedSetId);
  if (original === undefined) throw new Error('fixture set missing');
  const rowLabel = (reps: number) =>
    historyCopy.detail.setRowLabel(
      1,
      formatKg(original.weightCentikg),
      reps,
      formatRir(original.rirHalves),
      'normal',
    );
  await page.goto(`./#/history/${editedSessionId}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  // The recap is read-only: sets are edited in edit mode.
  await page.getByRole('button', { name: historyCopy.detail.menu }).tap();
  await page.getByRole('menuitem', { name: recapCopy.menu.editSession }).tap();
  await page.getByRole('button', { name: rowLabel(original.reps) }).tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(400);
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.reps)).toBe(original.reps);
  await wheel(page, loggingCopy.wheelNames.reps).focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => wheelValue(page, loggingCopy.wheelNames.reps)).toBe(original.reps + 1);
  await page.getByRole('button', { name: historyCopy.editSet.save }).tap();
  await expect(page.getByRole('button', { name: rowLabel(original.reps + 1) })).toBeVisible();

  const edited = withEditedSet(data, editedSetId, (entry) => ({ ...entry, reps: entry.reps + 1 }));
  const originalBase = statsBaseOf(data, '12w');
  const editedBase = statsBaseOf(edited, '12w');
  const editedVolume = weeklyVolume(editedBase);
  expect(editedVolume.currentKg).not.toBe(weeklyVolume(originalBase).currentKg);
  await openStats(page);
  await expect(
    paragraph(card(page, statsCopy.weeklyVolume.title), formatVolumeKg(editedVolume.currentKg)),
  ).toBeVisible();
  const rowLift = e1rmLifts(editedBase).find((lift) => lift.exerciseId === ROW_ID);
  const rowLiftBefore = e1rmLifts(originalBase).find((lift) => lift.exerciseId === ROW_ID);
  if (rowLift === undefined || rowLiftBefore === undefined) throw new Error('no Row lift');
  expect(rowLift.latest.top.tenths).not.toBe(rowLiftBefore.latest.top.tenths);
  await expect(
    card(page, statsCopy.e1rm.title).getByRole('link', {
      name: statsCopy.e1rm.openHistory(ROW_NAME),
    }),
  ).toContainText(formatTenths(rowLift.latest.top.tenths));

  // Delete the oldest session: the clip of the range moves a week on.
  const deletedDate = '2026-10-12';
  await page.goto(`./#/history/${sessionIdOf(deletedDate)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Push' })).toBeVisible();
  await page.getByRole('button', { name: historyCopy.detail.menu }).tap();
  await page.getByRole('menuitem', { name: historyCopy.detail.deleteSession }).tap();
  const confirm = page.getByRole('alertdialog');
  await expect(
    confirm.getByRole('heading', { name: historyCopy.dialogs.deleteSession.title }),
  ).toBeVisible();
  await confirm.getByRole('button', { name: historyCopy.dialogs.deleteSession.confirm }).tap();
  await expect(page).toHaveURL(/#\/history$/);

  const remaining = withoutSession(edited, deletedDate);
  const remainingVolume = weeklyVolume(statsBaseOf(remaining, '12w'));
  if (remainingVolume.averageKg === null) throw new Error('complete weeks remain');
  expect(remainingVolume.completeWeekCount).toBe(editedVolume.completeWeekCount - 1);
  await openStats(page);
  await expect(
    card(page, statsCopy.weeklyVolume.title).getByText(
      statsCopy.weeklyVolume.readoutAvg(
        remainingVolume.completeWeekCount,
        formatVolumeKg(remainingVolume.averageKg),
      ),
      { exact: true },
    ),
  ).toBeVisible();

  // The exercise page of Bench lost the session too.
  expect(sessionsWithExercise(remaining, BENCH_ID)).toBe(sessionsWithExercise(data, BENCH_ID) - 1);
  await page.goto(`./#/exercises/${BENCH_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: BENCH_NAME })).toBeVisible();
  await expect(
    page.getByText(exerciseHistoryCopy.sessions.count(sessionsWithExercise(remaining, BENCH_ID)), {
      exact: true,
    }),
  ).toBeVisible();
});

test('the 4w range changes the readout and the comparison line (STAT-01)', async ({ page }) => {
  const data = statsFixture();
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));
  await openStats(page);

  const volume = weeklyVolume(statsBaseOf(data, '4w'));
  if (volume.averageKg === null) throw new Error('4w has complete weeks');
  expect(volume.completeWeekCount).toBe(3);
  expect(volume.completeWeekCount).not.toBe(
    weeklyVolume(statsBaseOf(data, '12w')).completeWeekCount,
  );

  await page
    .getByRole('radiogroup', { name: statsCopy.range.group })
    .getByText(statsCopy.range.short['4w'], { exact: true })
    .tap();
  await expect(page.getByRole('radio', { name: statsCopy.range.long['4w'] })).toBeChecked();
  const weekly = card(page, statsCopy.weeklyVolume.title);
  await expect(
    weekly.getByText(statsCopy.weeklyVolume.readoutAvg(3, formatVolumeKg(volume.averageKg)), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    weekly.getByText(statsCopy.weeklyVolume.vsAvg(statsCopy.range.short['4w']).trim(), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    weekly.getByText(formatSignedPercent(volume.changePct), { exact: true }),
  ).toBeVisible();
});

/** The Stats cards at 360 px: nothing overflows and rows stay inside themselves. */
async function expectStatsToFit(page: Page): Promise<number> {
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(360);
  expect(await overflowing(page.locator('main'))).toEqual([]);

  // E1rmRow: every visible text and the sparkline lie inside the row's box.
  const outside = await card(page, statsCopy.e1rm.title)
    .getByRole('link')
    .evaluateAll((links) =>
      links.flatMap((link) => {
        const row = link.getBoundingClientRect();
        return Array.from(link.querySelectorAll('p, svg'))
          .filter((node) => {
            const box = node.getBoundingClientRect();
            return box.width > 1 && (box.left < row.left - 0.5 || box.right > row.right + 0.5);
          })
          .map((node) => (node.textContent ?? node.tagName).slice(0, 30));
      }),
    );
  expect(outside).toEqual([]);

  // Muscle rows: a row's value and its delta share one line, and neither leaves the row.
  const split = await card(page, statsCopy.muscle.title)
    .getByRole('group')
    .evaluateAll((rows) => {
      let compared = 0;
      const bad: string[] = [];
      for (const row of rows) {
        const box = row.getBoundingClientRect();
        const texts = Array.from(row.querySelectorAll('p'));
        const value = texts[1];
        const delta = texts[2];
        if (value === undefined || delta === undefined) continue;
        for (const node of [value, delta]) {
          if (node.getBoundingClientRect().right > box.right + 0.5) {
            bad.push(`${node.textContent} leaves its row`);
          }
        }
        if ((delta.textContent ?? '') === '') continue;
        compared += 1;
        const a = value.getBoundingClientRect();
        const b = delta.getBoundingClientRect();
        // Baseline alignment puts the 13px delta 3px below the top of the 16px value on one line;
        // a wrapped delta sits a whole line (18px or more) lower.
        if (Math.abs(a.top - b.top) > 6 || a.height > 24) {
          bad.push(`${value.textContent} ${delta.textContent} wraps (${a.top} vs ${b.top})`);
        }
      }
      return { compared, bad };
    });
  expect(split.bad).toEqual([]);
  return split.compared;
}

test('360 px: no Stats card, row or value block overflows and the today outline fits', async ({
  page,
}) => {
  const data = statsFixture();
  const fourAverage = weeklyVolume(statsBaseOf(data, '4w')).averageKg;
  if (fourAverage === null) throw new Error('4w has complete weeks');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));
  await openStats(page);
  expect(await page.evaluate(() => window.innerWidth)).toBe(360);

  const muscle = card(page, statsCopy.muscle.title);
  const segments = muscle.getByRole('radiogroup', { name: statsCopy.muscle.segmentGroup });
  const ranges = page.getByRole('radiogroup', { name: statsCopy.range.group });

  // 12 weeks: Hard sets, then Volume (no previous window: empty deltas).
  await expectStatsToFit(page);
  await segments.getByText(statsCopy.muscle.volume, { exact: true }).tap();
  await expectStatsToFit(page);

  // 4 weeks: the previous window has sessions, so the Volume rows carry a delta next to a
  // five-digit value, the widest value block.
  await ranges.getByText(statsCopy.range.short['4w'], { exact: true }).tap();
  await expect(page.getByRole('radio', { name: statsCopy.range.long['4w'] })).toBeChecked();
  // The new range's figures arrive from a fresh query: wait for its readout before measuring.
  await expect(
    card(page, statsCopy.weeklyVolume.title).getByText(
      statsCopy.weeklyVolume.readoutAvg(3, formatVolumeKg(fourAverage)),
      { exact: true },
    ),
  ).toBeVisible();
  const compared = await expectStatsToFit(page);
  expect(compared).toBeGreaterThan(0);
  await expect(
    muscle.getByRole('group', { name: /^Quads: \d{2},\d{3} kg per week, / }),
  ).toBeVisible();
  await segments.getByText(statsCopy.muscle.hardSets, { exact: true }).tap();
  await expectStatsToFit(page);

  // The calendar's today outline (2px plus a 1px offset) clears its right neighbour.
  const today = await page.locator('[data-today="true"]').boundingBox();
  const neighbour = await page.locator('[data-date="2026-12-10"]').boundingBox();
  if (today === null || neighbour === null) throw new Error('calendar cells have no box');
  expect(neighbour.x - (today.x + today.width)).toBeGreaterThanOrEqual(3);

  // The exercise page: the long best set of the pull-up ('BW+12.5 × 6 · RIR 0.5').
  await page.goto(`./#/exercises/${PULLUP_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: PULLUP_NAME })).toBeVisible();
  await expect(page.getByText(/BW\+12\.5 × 6 · RIR 0\.5/).first()).toBeVisible();
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(360);
  expect(await overflowing(page.locator('main'))).toEqual([]);
});

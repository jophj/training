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
import { formatRir } from '../src/domain/units';
import { muscleGroupLabel } from '../src/ui/copy/muscleGroups';
import { settingsCopy } from '../src/ui/copy/settings';
import { shellCopy } from '../src/ui/copy/shell';
import { formatSetText, statsCopy } from '../src/ui/copy/stats';
import { formatLoad, formatVolumeKg } from '../src/ui/copy/volume';
import { importBackupFile } from './phase3-data';
import { PHASE5_NOW, statsBackup, statsBaseOf, statsFixture } from './phase5-data';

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

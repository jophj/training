import { expect, type Page, test } from '@playwright/test';
import { formatTenths } from '../src/domain/stats/e1rm';
import { e1rmLifts } from '../src/domain/stats/e1rmLifts';
import { exerciseHistoryCopy } from '../src/ui/copy/exerciseHistory';
import { historyCopy } from '../src/ui/copy/history';
import { shellCopy } from '../src/ui/copy/shell';
import { statsCopy } from '../src/ui/copy/stats';
import { importBackupFile } from './phase3-data';
import {
  BENCH_ID,
  BENCH_NAME,
  PHASE5_NOW,
  ROW_ID,
  ROW_NAME,
  sessionIdOf,
  sessionsWithExercise,
  statsBackup,
  statsBaseOf,
  statsFixture,
} from './phase5-data';

// The exercise history page in a production build (HIST-03): from an Estimated 1RM row on Stats
// and from a card menu in History, with Back returning to the opener, and a session header opening
// that session. The clock and zone are pinned as in stats.spec.ts and the history is imported
// through Settings. Expected figures come from the same fixture with the domain functions.

test.use({ timezoneId: 'Europe/Rome' });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: PHASE5_NOW });
});

async function openStats(page: Page): Promise<void> {
  await page.goto('./#/stats');
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.stats.title })).toBeVisible();
  await expect(page.getByRole('region', { name: statsCopy.e1rm.title, exact: true })).toBeVisible();
}

test('from an e1RM row the exercise page opens, and Back returns to Stats (HIST-03)', async ({
  page,
}) => {
  const data = statsFixture();
  const bench = e1rmLifts(statsBaseOf(data, '12w')).find((lift) => lift.exerciseId === BENCH_ID);
  if (bench === undefined) throw new Error('the fixture has e1RM-eligible Bench sets');
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));
  await openStats(page);

  const open = async () => {
    await page
      .getByRole('region', { name: statsCopy.e1rm.title, exact: true })
      .getByRole('link', { name: statsCopy.e1rm.openHistory(BENCH_NAME) })
      .tap();
    await expect(page).toHaveURL(new RegExp(`#/exercises/${BENCH_ID}$`));
  };
  await open();
  await expect(page.getByRole('heading', { level: 1, name: BENCH_NAME })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: exerciseHistoryCopy.e1rm.title }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: exerciseHistoryCopy.best.title }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: exerciseHistoryCopy.sessions.heading }),
  ).toBeVisible();
  // The sessions count is the fixture's number of sessions with the exercise, and the latest
  // e1RM is the figure the Stats row showed.
  await expect(
    page.getByText(exerciseHistoryCopy.sessions.count(sessionsWithExercise(data, BENCH_ID)), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('article')).toHaveCount(sessionsWithExercise(data, BENCH_ID));
  // The headline comes first in the card; the chart's axis may repeat the same figure after it.
  await expect(
    page
      .getByRole('region', { name: exerciseHistoryCopy.e1rm.title, exact: true })
      .locator('p')
      .filter({ hasText: new RegExp(`^${formatTenths(bench.latest.top.tenths)}$`) })
      .first(),
  ).toBeVisible();

  // The page's own Back button, then the browser's back, both land on Stats.
  await page.getByRole('button', { name: exerciseHistoryCopy.back }).tap();
  await expect(page).toHaveURL(/#\/stats$/);
  await expect(page.getByRole('region', { name: statsCopy.e1rm.title, exact: true })).toBeVisible();
  await open();
  await page.goBack();
  await expect(page).toHaveURL(/#\/stats$/);
  await expect(page.getByRole('region', { name: statsCopy.e1rm.title, exact: true })).toBeVisible();
});

test('from the History exercise menu the page opens, and a session header opens that session (HIST-03)', async ({
  page,
}) => {
  const data = statsFixture();
  const newest = sessionIdOf('2026-12-07');
  await page.goto('./');
  await importBackupFile(page, statsBackup(data));

  // The newest session is a Pull: E2E Row is its first card, E2E Pull-up its second.
  await page.goto(`./#/history/${newest}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  await page.getByRole('button', { name: historyCopy.detail.cardMenu }).first().tap();
  await page.getByRole('menuitem', { name: historyCopy.menu.exerciseHistory }).tap();
  await expect(page).toHaveURL(new RegExp(`#/exercises/${ROW_ID}$`));
  await expect(page.getByRole('heading', { level: 1, name: ROW_NAME })).toBeVisible();
  await expect(
    page.getByText(exerciseHistoryCopy.sessions.count(sessionsWithExercise(data, ROW_ID)), {
      exact: true,
    }),
  ).toBeVisible();

  // Back returns to the session it was opened from.
  await page.getByRole('button', { name: exerciseHistoryCopy.back }).tap();
  await expect(page).toHaveURL(new RegExp(`#/history/${newest}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
  await page.getByRole('button', { name: historyCopy.detail.cardMenu }).first().tap();
  await page.getByRole('menuitem', { name: historyCopy.menu.exerciseHistory }).tap();
  await expect(page.getByRole('heading', { level: 1, name: ROW_NAME })).toBeVisible();

  // The first session header (newest first) opens that session in History.
  await page
    .getByRole('link', { name: /^Open session / })
    .first()
    .tap();
  await expect(page).toHaveURL(new RegExp(`#/history/${newest}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Pull' })).toBeVisible();
});

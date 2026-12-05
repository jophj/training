// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { e1rmTenths, formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { App } from '../App';
import { statsCopy } from '../copy/stats';
import { render } from '../test/render';
import { exerciseHistoryPath } from './routes';
import { resetStatsView } from './viewState';

const BENCH_ID = 'test:trend-bench';
const SQUAT_ID = 'test:trend-squat';

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function finished(id: string, localDate: string): Session {
  const [year = 2026, month = 1, day = 1] = localDate.split('-').map(Number);
  const startedAt = new Date(year, month - 1, day, 18, 0).getTime();
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 3_600_000,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
}

function setRow(
  id: string,
  sessionId: string,
  exerciseId: string,
  index: number,
  weightKg: number,
  reps: number,
  rirHalves: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}:${exerciseId}`,
    exerciseId,
    index,
    weightCentikg: weightKg * 100,
    reps,
    rirHalves,
    kind,
    loggedAt: index,
  };
}

async function clearTrainingRows() {
  await db.transaction(
    'rw',
    [db.sessions, db.sets, db.exercises, db.sessionExercises],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sets.clear(),
        db.sessionExercises.clear(),
        db.exercises.bulkDelete([BENCH_ID, SQUAT_ID]),
      ]);
    },
  );
}

describe('Stats trend cards', () => {
  beforeEach(async () => {
    resetStatsView();
    window.location.hash = '#/stats';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearTrainingRows();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTrainingRows();
  });

  describe('Estimated 1RM card', () => {
    async function seedLifts() {
      await db.exercises.bulkPut([exercise(BENCH_ID, 'E Bench'), exercise(SQUAT_ID, 'E Squat')]);
      await db.sessions.bulkPut([
        finished('s1', '2026-11-23'),
        finished('s2', '2026-11-30'),
        finished('s3', '2026-12-07'),
      ]);
      await db.sets.bulkPut([
        setRow('b1', 's1', BENCH_ID, 0, 100, 8, 2),
        setRow('b2', 's2', BENCH_ID, 0, 110, 6, 2),
        setRow('b3', 's3', BENCH_ID, 0, 105, 6, 2),
        setRow('q3', 's3', SQUAT_ID, 1, 140, 5, 0),
      ]);
    }

    it('lists each lift with its latest e1RM, best set and change, and opens its history', async () => {
      await seedLifts();

      render(<App />);

      const benchLink = await screen.findByRole('link', { name: 'Open E Bench history' });
      const squatLink = screen.getByRole('link', { name: 'Open E Squat history' });
      const links = screen.getAllByRole('link', { name: /^Open .* history$/ });
      expect(links).toEqual([benchLink, squatLink]);

      const latest = e1rmTenths(10500, 6, 2);
      const first = e1rmTenths(10000, 8, 2);
      expect(within(benchLink).getByText(formatTenths(latest))).toBeTruthy();
      expect(within(benchLink).getByText('best: 110 × 6 · RIR 1')).toBeTruthy();
      expect(within(benchLink).getByText(formatDeltaTenths(latest, first))).toBeTruthy();
      expect(formatDeltaTenths(latest, first)).toBe('−0.5');
      const sparkline = within(benchLink).getByRole('img');
      expect(sparkline.getAttribute('aria-label')).toBe(
        statsCopy.e1rm.sparklineName('E Bench', 3, formatTenths(first), formatTenths(latest)),
      );

      expect(within(squatLink).getByText(formatTenths(e1rmTenths(14000, 5, 0)))).toBeTruthy();
      expect(within(squatLink).getByText('best: 140 × 5 · RIR 0')).toBeTruthy();
      expect(within(squatLink).getByText(statsCopy.dash)).toBeTruthy();

      expect(benchLink.getAttribute('href')).toBe(`#${exerciseHistoryPath(BENCH_ID)}`);
      fireEvent.click(benchLink);
      expect(await screen.findByRole('heading', { level: 1, name: 'E Bench' })).toBeTruthy();
    });
  });
});

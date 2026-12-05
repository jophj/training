// @vitest-environment happy-dom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Session, type SetEntry } from '../../db/schema';
import { statsCopy } from '../copy/stats';
import { Stats } from '../screens/Stats';
import { render } from '../test/render';

const EXERCISE_ID = 'test:stats-bench';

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
  index: number,
  weightKg: number,
  reps: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}:ex`,
    exerciseId: EXERCISE_ID,
    index,
    weightCentikg: weightKg * 100,
    reps,
    rirHalves: 2,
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
        db.exercises.delete(EXERCISE_ID),
      ]);
    },
  );
}

describe('Stats screen: weekly volume', () => {
  beforeEach(async () => {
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

  it('shows this week against the mean of the complete weeks and updates when a set is deleted', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.bulkPut([
      finished('s1', '2026-11-23'),
      finished('s2', '2026-11-30'),
      finished('s3', '2026-12-07'),
      { ...finished('s4', '2026-12-09'), status: 'active', endedAt: null },
    ]);
    await db.sets.bulkPut([
      setRow('a1', 's1', 0, 100, 10),
      setRow('b1', 's2', 0, 100, 10),
      setRow('b2', 's2', 1, 100, 10),
      setRow('c1', 's3', 0, 100, 8),
      setRow('c2', 's3', 1, 100, 8),
      setRow('cw', 's3', 2, 40, 10, 'warmup'),
      setRow('d1', 's4', 0, 200, 10),
    ]);

    render(<Stats />);

    expect(await screen.findByText('1,600')).toBeTruthy();
    expect(screen.getByText('+7%')).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('12w').trim())).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.readoutAvg(2, '1,500'))).toBeTruthy();

    await db.sets.delete('c2');

    await waitFor(() => expect(screen.getByText('800')).toBeTruthy());
    expect(screen.getByText('−47%')).toBeTruthy();
  });
});

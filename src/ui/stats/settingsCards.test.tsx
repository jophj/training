// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { settingsCopy } from '../copy/settings';
import { statsCopy } from '../copy/stats';
import { Stats } from '../screens/Stats';
import { render } from '../test/render';
import { resetStatsView } from './viewState';

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(async () => {}),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

const BENCH_ID = 'test:cards-bench';
const settingsKeys = ['weeklySessionTarget', 'hardSetMaxRirHalves'];

function exercise(id: string, name: string, primaryMuscle = 'chest'): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle: primaryMuscle as Exercise['primaryMuscle'],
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

async function clearRows() {
  await db.transaction(
    'rw',
    [db.sessions, db.sets, db.exercises, db.sessionExercises, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sets.clear(),
        db.sessionExercises.clear(),
        db.exercises.where('id').startsWith('test:cards-').delete(),
        db.settings.bulkDelete(settingsKeys),
      ]);
    },
  );
}

describe('Stats settings cards', () => {
  beforeEach(async () => {
    resetStatsView();
    window.location.hash = '#/stats';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearRows();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearRows();
  });

  describe('Per muscle group card', () => {
    const muscleCard = () => screen.getByRole('region', { name: statsCopy.muscle.title });
    const row = (name: RegExp | string) => within(muscleCard()).getByRole('group', { name });

    /** Two complete weeks (23 and 30 Nov) with a chest set at RIR 2, 3, 3.5 and a warm-up at 0. */
    async function seedChestWeeks() {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.bulkPut([finished('s1', '2026-11-23'), finished('s2', '2026-11-30')]);
      await db.sets.bulkPut(
        ['s1', 's2'].flatMap((sessionId) => [
          setRow(`${sessionId}-w`, sessionId, BENCH_ID, 0, 40, 10, 0, 'warmup'),
          setRow(`${sessionId}-a`, sessionId, BENCH_ID, 1, 100, 5, 4),
          setRow(`${sessionId}-b`, sessionId, BENCH_ID, 2, 100, 5, 6),
          setRow(`${sessionId}-c`, sessionId, BENCH_ID, 3, 100, 5, 7),
        ]),
      );
    }

    it('changes the hard-set threshold from the card and the counts follow at once', async () => {
      await seedChestWeeks();

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.muscle.title });
      // RIR 2 and 3 count with the default threshold; RIR 3.5 and the warm-up do not.
      const chest = () => row(/^Chest:/);
      expect(within(chest()).getByText('2.0')).toBeTruthy();
      const opener = screen.getByRole('button', { name: settingsCopy.stats.thresholdName('3') });
      expect(opener.textContent).toBe(settingsCopy.stats.thresholdValue('3'));

      fireEvent.click(opener);
      fireEvent.click(
        await screen.findByRole('button', { name: settingsCopy.stats.thresholdSheet.raise }),
      );
      fireEvent.click(screen.getByRole('button', { name: settingsCopy.stats.thresholdSheet.save }));

      await waitFor(() => expect(within(chest()).getByText('3.0')).toBeTruthy());
      const changed = await screen.findByRole('button', {
        name: settingsCopy.stats.thresholdName('3.5'),
      });
      expect(changed.textContent).toBe(settingsCopy.stats.thresholdValue('3.5'));
      expect((await db.settings.get('hardSetMaxRirHalves'))?.value).toBe(7);
    });
  });
});

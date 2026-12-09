// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { recapCopy } from '../copy/recap';
import { formatSessionDate } from '../copy/volume';
import { render } from '../test/render';

// The figures grid and the baseline line of each recap exercise card (06-04).

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn().mockResolvedValue(undefined),
}));

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'Test Bench',
  nameKey: 'test bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const A_START = Date.UTC(2026, 10, 24, 18, 0);
const B_START = A_START + 7 * DAY;

function session(id: string, startedAt: number, localDate: string): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 20 * MINUTE,
    localDate,
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function setOf(
  id: string,
  sessionId: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-bench`,
    exerciseId: BENCH.id,
    index,
    kind: 'normal',
    loggedAt,
    ...values,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
      ]);
    },
  );
}

/** Bench 80 x 8 on 24 Nov (A); 85 x 8 and a warm-up on 1 Dec (B). */
async function seedTwoSessions() {
  await db.sessions.bulkPut([
    session('A', A_START, '2026-11-24'),
    session('B', B_START, '2026-12-01'),
  ]);
  await db.sessionExercises.bulkPut(
    ['A', 'B'].map((sessionId) => ({
      id: `${sessionId}-bench`,
      sessionId,
      exerciseId: BENCH.id,
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    })),
  );
  await db.sets.bulkPut([
    setOf('a0', 'A', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, A_START + MINUTE),
    setOf(
      'b0',
      'B',
      0,
      { weightCentikg: 6000, reps: 10, rirHalves: 6, kind: 'warmup' },
      B_START + MINUTE,
    ),
    setOf('b1', 'B', 1, { weightCentikg: 8500, reps: 8, rirHalves: 4 }, B_START + 2 * MINUTE),
  ]);
}

async function openRecap(id: string) {
  window.location.hash = `#/history/${id}`;
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
}

describe('Recap exercise card figures (06-04)', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('compares the exercise with the last time before this session', async () => {
    await seedTwoSessions();
    await openRecap('B');

    const dateA = formatSessionDate('2026-11-24');
    const volume = await screen.findByRole('group', {
      name: `Working volume 680 kg, 40 more than ${dateA}`,
    });
    expect(volume.textContent).toContain('680');
    expect(volume.textContent).toContain('+40');
    expect(
      screen.getByRole('group', {
        name: new RegExp(`^Top set e1RM [0-9.]+ kg, .* than ${dateA}$`),
      }),
    ).toBeTruthy();
    expect(screen.getByText(recapCopy.exercise.vs(dateA))).toBeTruthy();
    expect(screen.queryByText(recapCopy.exercise.firstTime)).toBeNull();
  });

  it('says First time and shows no deltas for the first session of the exercise', async () => {
    await seedTwoSessions();
    await openRecap('A');

    expect(await screen.findByText(recapCopy.exercise.firstTime)).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Working volume 640 kg' })).toBeTruthy();
    expect(screen.queryByText(/more than|less than/)).toBeNull();
    expect(screen.queryByText(/^[+−]\d/)).toBeNull();
  });
  it('tags the set holding a record as of its session, and no set the first time (D-04, D-09)', async () => {
    await seedTwoSessions();
    await openRecap('B');

    expect(
      await screen.findByRole('group', {
        name: 'Set 2: 85 kg × 8, RIR 2, best e1RM, heaviest set',
      }),
    ).toBeTruthy();
    expect(screen.getByText(recapCopy.tags.bestE1rm)).toBeTruthy();
    expect(screen.getByText(recapCopy.tags.heaviest)).toBeTruthy();
    expect(screen.getByRole('group', { name: /^Set 1: .*, warm-up$/ })).toBeTruthy();

    cleanup();
    await openRecap('A');
    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.queryByText(recapCopy.tags.bestE1rm)).toBeNull();
    expect(screen.queryByText(recapCopy.tags.heaviest)).toBeNull();
  });

  type Seed = { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] };

  /** One finished session of one exercise, its sets logged a minute apart. */
  async function seedOne(
    id: string,
    startedAt: number,
    localDate: string,
    exercise: { id: string },
    values: Seed[],
  ) {
    await db.sessions.put(session(id, startedAt, localDate));
    await db.sessionExercises.put({
      id: `${id}-bench`,
      sessionId: id,
      exerciseId: exercise.id,
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    });
    await db.sets.bulkPut(
      values.map((entry, index) => ({
        ...setOf(`${id}-${index}`, id, index, entry, startedAt + (index + 1) * MINUTE),
        exerciseId: exercise.id,
      })),
    );
  }

  it('reads a dash for both deltas when the baseline holds only warm-ups (A4)', async () => {
    await seedOne('A', A_START, '2026-11-24', BENCH, [
      { weightCentikg: 6000, reps: 10, rirHalves: 6, kind: 'warmup' },
    ]);
    await seedOne('B', B_START, '2026-12-01', BENCH, [
      { weightCentikg: 8500, reps: 8, rirHalves: 4 },
    ]);
    await openRecap('B');

    const volume = await screen.findByRole('group', { name: 'Working volume 680 kg' });
    const e1rm = screen.getByRole('group', { name: /^Top set e1RM [0-9.]+ kg$/ });
    expect(volume.textContent).toContain(recapCopy.exercise.volumeCaption);
    expect(volume.textContent).toContain('—');
    expect(e1rm.textContent).toContain('—');
    expect(screen.getByText(recapCopy.exercise.vs(formatSessionDate('2026-11-24')))).toBeTruthy();
  });

  it('reads a dash for the e1RM, with no delta, when no set is eligible', async () => {
    await seedOne('A', A_START, '2026-11-24', BENCH, [
      { weightCentikg: 8000, reps: 8, rirHalves: 4 },
    ]);
    await seedOne('B', B_START, '2026-12-01', BENCH, [
      { weightCentikg: 8000, reps: 12, rirHalves: 0 },
    ]);
    await openRecap('B');

    const e1rm = await screen.findByRole('group', { name: 'Top set e1RM — kg' });
    expect(e1rm.textContent).toBe(`——${recapCopy.exercise.e1rmCaption}`);
  });

  it('reads dashes for a bodyweight exercise with no bodyweight setting and no added load', async () => {
    const pullUp: Exercise = {
      ...BENCH,
      id: 'test:pullup',
      name: 'Test Pull-up',
      nameKey: 'test pull-up',
      loadType: 'bodyweight',
    };
    await db.exercises.put(pullUp);
    await seedOne('A', A_START, '2026-11-24', pullUp, [
      { weightCentikg: 0, reps: 8, rirHalves: 4 },
    ]);
    await seedOne('B', B_START, '2026-12-01', pullUp, [
      { weightCentikg: 0, reps: 9, rirHalves: 4 },
    ]);
    await openRecap('B');

    const volume = await screen.findByRole('group', { name: 'Working volume — kg' });
    const e1rm = screen.getByRole('group', { name: 'Top set e1RM — kg' });
    // Value and delta both read a dash: nothing numeric is compared (D-05).
    expect(volume.textContent).toBe(`——${recapCopy.exercise.volumeCaption}`);
    expect(e1rm.textContent).toBe(`——${recapCopy.exercise.e1rmCaption}`);
  });

  it('tags the heaviest set alone when no set is e1RM-eligible, and gives an untagged row no chip', async () => {
    await seedOne('A', A_START, '2026-11-24', BENCH, [
      { weightCentikg: 8000, reps: 8, rirHalves: 4 },
    ]);
    await seedOne('B', B_START, '2026-12-01', BENCH, [
      { weightCentikg: 6000, reps: 10, rirHalves: 6, kind: 'warmup' },
      { weightCentikg: 9000, reps: 12, rirHalves: 0 },
    ]);
    await openRecap('B');

    const warmUp = await screen.findByRole('group', { name: /^Set 1: .*, warm-up$/ });
    expect(warmUp.textContent).not.toContain(recapCopy.tags.heaviest);
    expect(
      screen.getByRole('group', { name: 'Set 2: 90 kg × 12, RIR 0, heaviest set' }),
    ).toBeTruthy();
    expect(screen.getAllByText(recapCopy.tags.heaviest)).toHaveLength(1);
    expect(screen.queryByText(recapCopy.tags.bestE1rm)).toBeNull();
    expect(screen.getByRole('group', { name: 'Top set e1RM — kg' }).textContent).toContain('—');
  });

  it('reads Best e1RM before Heaviest set as separate chips on the second line', async () => {
    await seedTwoSessions();
    await openRecap('B');

    const chips = await screen.findAllByText(/^(Best e1RM|Heaviest set)$/);
    expect(chips.map((chip) => chip.textContent)).toEqual([
      recapCopy.tags.bestE1rm,
      recapCopy.tags.heaviest,
    ]);
    expect(screen.queryByText(/\bPR\b|^New$|!/)).toBeNull();
  });

  it('reads 0 and 0.0 and says same as when nothing changed', async () => {
    await seedOne('A', A_START, '2026-11-24', BENCH, [
      { weightCentikg: 8000, reps: 8, rirHalves: 4 },
    ]);
    await seedOne('B', B_START, '2026-12-01', BENCH, [
      { weightCentikg: 8000, reps: 8, rirHalves: 4 },
    ]);
    await openRecap('B');

    const dateA = formatSessionDate('2026-11-24');
    const volume = await screen.findByRole('group', {
      name: `Working volume 640 kg, same as ${dateA}`,
    });
    const e1rm = screen.getByRole('group', {
      name: new RegExp(`^Top set e1RM .* kg, same as ${dateA}$`),
    });
    expect(volume.textContent).toBe(`6400${recapCopy.exercise.volumeCaption}`);
    expect(e1rm.textContent).toContain('0.0');
  });

  it('shows the figures of a card whose exercise row is missing, valued as an external load', async () => {
    await seedOne('B', B_START, '2026-12-01', { id: 'test:ghost' }, [
      { weightCentikg: 5000, reps: 8, rirHalves: 4 },
    ]);
    await openRecap('B');

    expect(await screen.findByRole('group', { name: 'Working volume 400 kg' })).toBeTruthy();
    expect(screen.getByText(recapCopy.exercise.firstTime)).toBeTruthy();
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { lastTimeFor } from './comparisonRepo';
import { loadSessionRecap } from './recapRepo';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
  type TrainingDb,
} from './schema';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function freshDb(): TrainingDb {
  const database = createDb(`recap-${opened.length}-${Math.random()}`);
  opened.push(database);
  return database;
}

const BENCH: Exercise = {
  id: 'bench',
  name: 'Bench',
  nameKey: 'bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1_000_000,
    endedAt: 1_000_000 + 30 * 60_000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function card(sessionId: string, order: number, exerciseId: string): SessionExercise {
  return {
    id: `${sessionId}-${exerciseId}`,
    sessionId,
    exerciseId,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

let counter = 0;

function set(sessionId: string, exerciseId = 'bench', weightCentikg = 8_000, reps = 8): SetEntry {
  counter += 1;
  return {
    id: `set${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg,
    reps,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: counter,
  };
}

async function seed(database: TrainingDb, ids: string[]) {
  await database.exercises.put(BENCH);
  for (const id of ids) {
    await database.sessionExercises.put(card(id, 0, 'bench'));
  }
}

async function rowCounts(database: TrainingDb) {
  return {
    sessions: await database.sessions.count(),
    sessionExercises: await database.sessionExercises.count(),
    sets: await database.sets.count(),
    exercises: await database.exercises.count(),
    settings: await database.settings.count(),
  };
}

describe('loadSessionRecap', () => {
  it('is null for an unknown session', async () => {
    expect(await loadSessionRecap(freshDb(), 'missing')).toBeNull();
  });

  it('returns the detail and no recap for an active session', async () => {
    const database = freshDb();
    await database.sessions.put(session('live', { status: 'active', endedAt: null }));

    const data = await loadSessionRecap(database, 'live');

    expect(data?.detail.view.session.id).toBe('live');
    expect(data?.recap).toBeNull();
  });

  it('gives a finished session recap figures equal to the detail figures', async () => {
    const database = freshDb();
    await database.sessions.put(session('done'));
    await seed(database, ['done']);
    await database.sets.bulkPut([set('done'), set('done')]);

    const data = await loadSessionRecap(database, 'done');

    expect(data?.recap?.figures).toEqual(data?.detail.figures);
    expect(data?.recap?.figures.workingSets).toBe(2);
  });

  it('leaves a card without sets out of the recap exercises', async () => {
    const database = freshDb();
    await database.sessions.put(session('done'));
    await seed(database, ['done']);
    await database.exercises.put({ ...BENCH, id: 'row', name: 'Row', nameKey: 'row' });
    await database.sessionExercises.put(card('done', 1, 'row'));
    await database.sets.put(set('done'));

    const data = await loadSessionRecap(database, 'done');

    expect(data?.recap?.exercises.map((entry) => entry.card.sessionExercise.exerciseId)).toEqual([
      'bench',
    ]);
  });

  it('reads the hard-set threshold: 6 by default and the setting once stored', async () => {
    const database = freshDb();
    await database.sessions.put(session('done'));

    expect((await loadSessionRecap(database, 'done'))?.recap?.hardSetMaxRirHalves).toBe(6);

    await database.settings.put({ key: 'hardSetMaxRirHalves', value: 4 });

    expect((await loadSessionRecap(database, 'done'))?.recap?.hardSetMaxRirHalves).toBe(4);
  });

  it('writes nothing', async () => {
    const database = freshDb();
    await database.sessions.put(session('done'));
    await seed(database, ['done']);
    await database.sets.put(set('done'));
    const before = await rowCounts(database);

    await loadSessionRecap(database, 'done');

    expect(await rowCounts(database)).toEqual(before);
  });

  it('compares with the session before it, and an older recap keeps its own baseline when a newer one is logged', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('A', { startedAt: 1_000_000, localDate: '2026-12-01' }),
      session('B', { startedAt: 2_000_000, localDate: '2026-12-02' }),
    ]);
    await seed(database, ['A', 'B']);
    await database.sets.bulkPut([set('A'), set('B'), set('B')]);

    const first = await loadSessionRecap(database, 'B');
    expect(first?.recap?.comparison).toMatchObject({ kind: 'baseline', baselineId: 'A' });
    expect((await loadSessionRecap(database, 'A'))?.recap?.comparison).toEqual({
      kind: 'first',
      label: 'Push',
    });

    // A newer session is logged: neither recap changes.
    await database.sessions.put(session('C', { startedAt: 3_000_000, localDate: '2026-12-03' }));
    await database.sessionExercises.put(card('C', 0, 'bench'));
    await database.sets.put(set('C'));

    expect((await loadSessionRecap(database, 'B'))?.recap?.comparison).toEqual(
      first?.recap?.comparison,
    );
    expect((await loadSessionRecap(database, 'A'))?.recap?.comparison).toEqual({
      kind: 'first',
      label: 'Push',
    });
    expect((await loadSessionRecap(database, 'C'))?.recap?.comparison).toMatchObject({
      kind: 'baseline',
      baselineId: 'B',
    });
  });
  describe('exercise baselines (06-04)', () => {
    it('takes the baseline from another label (D-07)', async () => {
      const database = freshDb();
      await database.sessions.bulkPut([
        session('A', { startedAt: 1_000_000, label: 'Pull', labelKey: 'pull' }),
        session('B', { startedAt: 2_000_000 }),
      ]);
      await seed(database, ['A', 'B']);
      await database.sets.bulkPut([set('A'), set('B')]);

      const data = await loadSessionRecap(database, 'B');

      expect(data?.recap?.exercises[0]?.asOf.baseline?.session.id).toBe('A');
    });

    it('never takes a later session as the baseline, before or after it exists', async () => {
      const database = freshDb();
      await database.sessions.bulkPut([
        session('A', { startedAt: 1_000_000 }),
        session('B', { startedAt: 2_000_000 }),
      ]);
      await seed(database, ['A', 'B']);
      await database.sets.bulkPut([set('A'), set('B')]);

      const before = await loadSessionRecap(database, 'B');
      await database.sessions.put(session('C', { startedAt: 3_000_000 }));
      await database.sessionExercises.put(card('C', 0, 'bench'));
      await database.sets.put(set('C'));
      const after = await loadSessionRecap(database, 'B');

      expect(before?.recap?.exercises[0]?.asOf.baseline?.session.id).toBe('A');
      expect(after?.recap?.exercises[0]?.asOf).toEqual(before?.recap?.exercises[0]?.asOf);
      expect(
        (await loadSessionRecap(database, 'A'))?.recap?.exercises[0]?.asOf.baseline,
      ).toBeNull();
    });

    it('ignores the sets of an active session', async () => {
      const database = freshDb();
      await database.sessions.bulkPut([
        session('live', { startedAt: 1_000_000, status: 'active', endedAt: null }),
        session('B', { startedAt: 2_000_000 }),
      ]);
      await seed(database, ['live', 'B']);
      await database.sets.bulkPut([set('live'), set('B')]);

      const data = await loadSessionRecap(database, 'B');

      expect(data?.recap?.exercises[0]?.asOf.baseline).toBeNull();
    });

    it("names the session lastTimeFor names for the newest session's exercises", async () => {
      const database = freshDb();
      await database.exercises.put({ ...BENCH, id: 'row', name: 'Row', nameKey: 'row' });
      await database.sessions.bulkPut([
        session('A', { startedAt: 1_000_000, label: 'Pull', labelKey: 'pull' }),
        session('B', { startedAt: 2_000_000 }),
        session('N', { startedAt: 3_000_000 }),
      ]);
      await seed(database, ['A', 'B', 'N']);
      await database.sessionExercises.bulkPut([card('B', 1, 'row'), card('N', 1, 'row')]);
      await database.sets.bulkPut([set('A'), set('B'), set('B', 'row'), set('N'), set('N', 'row')]);

      const data = await loadSessionRecap(database, 'N');

      const exercises = data?.recap?.exercises ?? [];
      expect(exercises).toHaveLength(2);
      for (const exercise of exercises) {
        const exerciseId = exercise.card.sessionExercise.exerciseId;
        const last = await lastTimeFor(database, exerciseId, 'N');
        expect(exercise.asOf.baseline?.session.id).toBe(last?.session.id);
      }
    });
  });
});

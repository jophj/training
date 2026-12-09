import { afterEach, describe, expect, it } from 'vitest';
import { findBaseline, findBaselineBefore, lastTimeFor, loadBodyweights } from './comparisonRepo';
import { lastTimeSets } from './prefillRepo';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';
import { BODYWEIGHT_SETTING_KEY } from './settingsRepo';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function freshDb(): TrainingDb {
  const database = createDb(`comparison-${opened.length}-${Math.random()}`);
  opened.push(database);
  return database;
}

function exercise(id: string, loadType: Exercise['loadType'] = 'external'): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function session(id: string, patch: Partial<Session>): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1_000,
    endedAt: 2_000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

let counter = 0;

function set(sessionId: string, kind: SetEntry['kind'] = 'normal', exerciseId = 'bench'): SetEntry {
  counter += 1;
  return {
    id: `set${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-se`,
    exerciseId,
    index: counter,
    weightCentikg: 8_000,
    reps: 8,
    rirHalves: 2,
    kind,
    loggedAt: counter,
  };
}

describe('findBaseline', () => {
  it('skips the active session, a warm-up-only session and other labels, and picks the newest', async () => {
    const database = freshDb();
    await database.exercises.bulkPut([exercise('bench', 'bodyweight')]);
    await database.sessions.bulkPut([
      session('older', { startedAt: 1_000 }),
      session('newer', { startedAt: 5_000 }),
      session('warm', { startedAt: 6_000 }),
      session('other', { startedAt: 7_000, label: 'Pull', labelKey: 'pull' }),
      session('live', { startedAt: 8_000, status: 'active', endedAt: null }),
    ]);
    await database.sets.bulkPut([
      set('older'),
      set('newer'),
      set('newer', 'warmup'),
      set('warm', 'warmup'),
      set('other'),
      set('live'),
    ]);

    const baseline = await findBaseline(database, 'push', 'live');

    expect(baseline?.session.id).toBe('newer');
    expect(baseline?.sets).toHaveLength(2);
    expect(baseline?.exercises.get('bench')?.loadType).toBe('bodyweight');
  });

  it('orders equal startedAt by id', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 3_000 }),
      session('c', { startedAt: 3_000 }),
      session('b', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('a'), set('b'), set('c')]);

    expect((await findBaseline(database, 'push', 'live'))?.session.id).toBe('c');
  });

  it('never returns the excluded session even when it is finished', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 3_000 }),
      session('b', { startedAt: 4_000 }),
    ]);
    await database.sets.bulkPut([set('a'), set('b')]);

    expect((await findBaseline(database, 'push', 'b'))?.session.id).toBe('a');
  });

  it('has no baseline for an unlabeled session: unlabeled sessions are never compared', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 3_000, label: '', labelKey: '' }),
      session('b', { startedAt: 4_000, label: '', labelKey: '' }),
      session('live', {
        startedAt: 5_000,
        label: '',
        labelKey: '',
        status: 'active',
        endedAt: null,
      }),
    ]);
    await database.sets.bulkPut([set('a'), set('b'), set('live')]);

    expect(await findBaseline(database, '', 'live')).toBeNull();
  });

  it('is null when nothing qualifies', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('warm', { startedAt: 3_000 }),
      session('live', { startedAt: 4_000, status: 'active', endedAt: null }),
    ]);
    await database.sets.bulkPut([set('warm', 'warmup'), set('live')]);

    expect(await findBaseline(database, 'push', 'live')).toBeNull();
    expect(await findBaseline(database, 'legs', 'live')).toBeNull();
  });
});

describe('findBaselineBefore', () => {
  it('returns the newest earlier session and ignores a later one (as of the session, D-06)', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('A', { startedAt: 1_000 }),
      session('B', { startedAt: 2_000 }),
      session('C', { startedAt: 3_000 }),
      session('D', { startedAt: 4_000 }),
    ]);
    await database.sets.bulkPut([set('A'), set('B'), set('C'), set('D')]);

    const baseline = await findBaselineBefore(database, {
      id: 'C',
      labelKey: 'push',
      startedAt: 3_000,
    });

    expect(baseline?.session.id).toBe('B');
    expect(baseline?.sets).toHaveLength(1);
  });

  it('skips a warm-up-only session', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('B', { startedAt: 2_000 }),
      session('warm', { startedAt: 2_500 }),
      session('C', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('B'), set('warm', 'warmup'), set('C')]);

    const baseline = await findBaselineBefore(database, {
      id: 'C',
      labelKey: 'push',
      startedAt: 3_000,
    });

    expect(baseline?.session.id).toBe('B');
  });

  it('never returns an unfinished session or the session itself', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('live', { startedAt: 2_000, status: 'active', endedAt: null }),
      session('C', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('live'), set('C')]);

    expect(
      await findBaselineBefore(database, { id: 'C', labelKey: 'push', startedAt: 3_000 }),
    ).toBeNull();
  });

  it('finds a candidate with an equal startedAt and a smaller id, not a larger one', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 3_000 }),
      session('b', { startedAt: 3_000 }),
      session('c', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('a'), set('b'), set('c')]);

    const before = await findBaselineBefore(database, {
      id: 'b',
      labelKey: 'push',
      startedAt: 3_000,
    });
    const first = await findBaselineBefore(database, {
      id: 'a',
      labelKey: 'push',
      startedAt: 3_000,
    });

    expect(before?.session.id).toBe('a');
    expect(first).toBeNull();
  });

  it('never returns another label', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('pull', { startedAt: 2_000, label: 'Pull', labelKey: 'pull' }),
      session('C', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('pull'), set('C')]);

    expect(
      await findBaselineBefore(database, { id: 'C', labelKey: 'push', startedAt: 3_000 }),
    ).toBeNull();
  });

  it('has no baseline for an unlabeled session even with earlier unlabeled sessions (A5)', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 1_000, label: '', labelKey: '' }),
      session('b', { startedAt: 2_000, label: '', labelKey: '' }),
    ]);
    await database.sets.bulkPut([set('a'), set('b')]);

    expect(
      await findBaselineBefore(database, { id: 'b', labelKey: '', startedAt: 2_000 }),
    ).toBeNull();
  });

  it('is null when nothing qualifies', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([session('only', { startedAt: 1_000 })]);
    await database.sets.bulkPut([set('only')]);

    expect(
      await findBaselineBefore(database, { id: 'only', labelKey: 'push', startedAt: 1_000 }),
    ).toBeNull();
  });

  it('carries the exercises rows with their current load type', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench', 'bodyweight'));
    await database.sessions.bulkPut([
      session('B', { startedAt: 2_000 }),
      session('C', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('B'), set('C')]);

    const baseline = await findBaselineBefore(database, {
      id: 'C',
      labelKey: 'push',
      startedAt: 3_000,
    });

    expect(baseline?.exercises.get('bench')?.loadType).toBe('bodyweight');
  });

  it('names the same session as findBaseline for the newest finished session (parity)', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('A', { startedAt: 1_000 }),
      session('B', { startedAt: 2_000 }),
      session('N', { startedAt: 3_000 }),
    ]);
    await database.sets.bulkPut([set('A'), set('B'), set('N')]);

    const asOf = await findBaselineBefore(database, {
      id: 'N',
      labelKey: 'push',
      startedAt: 3_000,
    });
    const live = await findBaseline(database, 'push', 'N');

    expect(asOf?.session.id).toBe('B');
    expect(asOf?.session.id).toBe(live?.session.id);
  });
});

describe('loadBodyweights', () => {
  it('returns no entry when the setting is absent', async () => {
    const database = freshDb();

    expect(await loadBodyweights(database)).toEqual([]);
  });

  it('returns the setting as one entry on or before every date', async () => {
    const database = freshDb();
    await database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: 8_300 });

    const entries = await loadBodyweights(database);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ weightCentikg: 8_300, measuredAt: 0 });
  });

  it.each(['x', 100])('treats %j as not set', async (value) => {
    const database = freshDb();
    await database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value });

    expect(await loadBodyweights(database)).toEqual([]);
  });
});

describe('lastTimeFor', () => {
  /** The card figures and the wheel prefill must name the very same sets (lastTimeSets). */
  async function expectSameSource(database: TrainingDb, expectedSessionId: string | null) {
    const last = await lastTimeFor(database, 'bench', 'live');
    const prefill = await lastTimeSets(database, 'bench', 'live');

    expect(last?.sets.map((entry) => entry.id) ?? []).toEqual(prefill.map((entry) => entry.id));
    expect(last?.session.id ?? null).toBe(expectedSessionId);
    if (last !== null) {
      expect(last.sets.every((entry) => entry.sessionId === last.session.id)).toBe(true);
    }
  }

  it('is null, like lastTimeSets, when the exercise was never done', async () => {
    const database = freshDb();

    await expectSameSource(database, null);
  });

  it('returns the session and its sets by index, warm-ups included', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([session('only', {})]);
    await database.sets.bulkPut([
      { ...set('only'), index: 2 },
      { ...set('only', 'warmup'), index: 0 },
      { ...set('only'), index: 1 },
    ]);

    await expectSameSource(database, 'only');
    const last = await lastTimeFor(database, 'bench', 'live');
    expect(last?.sets.map((entry) => entry.index)).toEqual([0, 1, 2]);
  });

  it('skips the active session even when its sets are the newest', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('done', { startedAt: 1_000 }),
      session('live', { startedAt: 9_000, status: 'active', endedAt: null }),
    ]);
    await database.sets.bulkPut([set('done'), set('live'), set('live')]);

    await expectSameSource(database, 'done');
  });

  it('skips another session that is not finished', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('done', { startedAt: 1_000 }),
      session('other', { startedAt: 9_000, status: 'active', endedAt: null }),
    ]);
    await database.sets.bulkPut([set('done'), set('other')]);

    await expectSameSource(database, 'done');
  });

  it('takes the newest of two finished sessions', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('older', { startedAt: 1_000 }),
      session('newer', { startedAt: 5_000 }),
    ]);
    await database.sets.bulkPut([set('older'), set('older'), set('newer')]);

    await expectSameSource(database, 'newer');
  });

  it('finds a session under another label', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('pull', { startedAt: 1_000, label: 'Pull', labelKey: 'pull' }),
    ]);
    await database.sets.bulkPut([set('pull')]);

    await expectSameSource(database, 'pull');
  });

  it('ignores finished sessions that only contain other exercises', async () => {
    const database = freshDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 1_000 }),
      session('b', { startedAt: 5_000 }),
    ]);
    await database.sets.bulkPut([set('a'), set('b', 'normal', 'squat')]);

    await expectSameSource(database, 'a');
  });
});

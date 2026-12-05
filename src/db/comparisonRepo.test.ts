import { afterEach, describe, expect, it } from 'vitest';
import { findBaseline, loadBodyweights } from './comparisonRepo';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';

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

describe('loadBodyweights', () => {
  it('returns every entry oldest first', async () => {
    const database = freshDb();
    await database.bodyweights.bulkPut([
      { id: 'b', measuredAt: 300, weightCentikg: 8_300 },
      { id: 'a', measuredAt: 100, weightCentikg: 8_100 },
      { id: 'c', measuredAt: 200, weightCentikg: 8_200 },
    ]);

    expect((await loadBodyweights(database)).map((entry) => entry.id)).toEqual(['a', 'c', 'b']);
  });
});

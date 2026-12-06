import { afterEach, describe, expect, it } from 'vitest';
import { loadExerciseHistory } from './exerciseHistoryRepo';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';
import { BODYWEIGHT_SETTING_KEY } from './settingsRepo';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function freshDb(): TrainingDb {
  const database = createDb(`exercise-history-${opened.length}-${Math.random()}`);
  opened.push(database);
  return database;
}

function exercise(id: string, patch: Partial<Exercise> = {}): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
    ...patch,
  };
}

function session(id: string, patch: Partial<Session> = {}): Session {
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

function set(
  sessionId: string,
  index: number,
  loggedAt: number,
  exerciseId = 'bench',
  patch: Partial<SetEntry> = {},
): SetEntry {
  counter += 1;
  return {
    id: `set${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-se`,
    exerciseId,
    index,
    weightCentikg: 8000,
    reps: 5,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
    ...patch,
  };
}

describe('loadExerciseHistory', () => {
  it('returns only the sets of the asked exercise', async () => {
    const database = freshDb();
    await database.exercises.bulkPut([exercise('bench'), exercise('squat')]);
    await database.sessions.put(session('s1'));
    await database.sets.bulkPut([set('s1', 0, 10, 'bench'), set('s1', 1, 20, 'squat')]);

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0]?.sets.map((entry) => entry.exerciseId)).toEqual(['bench']);
  });

  it('leaves out the sets of an active session', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.bulkPut([
      session('done'),
      session('live', { status: 'active', endedAt: null, startedAt: 9_000 }),
    ]);
    await database.sets.bulkPut([set('done', 0, 10), set('live', 0, 9_500)]);

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.sessions.map((entry) => entry.session.id)).toEqual(['done']);
  });

  it('drops a set whose session row is missing', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('s1'));
    await database.sets.bulkPut([set('s1', 0, 10), set('gone', 0, 20)]);

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.sessions.map((entry) => entry.session.id)).toEqual(['s1']);
  });

  it('sorts the sets of a session by index even when loggedAt order differs', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('s1'));
    // A later edit can leave loggedAt out of step with the set order.
    await database.sets.bulkPut([
      set('s1', 2, 10, 'bench', { reps: 12 }),
      set('s1', 0, 30, 'bench', { reps: 10 }),
      set('s1', 1, 20, 'bench', { reps: 11 }),
    ]);

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.sessions[0]?.sets.map((entry) => entry.index)).toEqual([0, 1, 2]);
    expect(history.sessions[0]?.sets.map((entry) => entry.reps)).toEqual([10, 11, 12]);
  });

  it('groups sets per session and returns the bodyweight entries', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.bulkPut([session('s1'), session('s2', { startedAt: 5_000 })]);
    await database.sets.bulkPut([set('s1', 0, 10), set('s2', 0, 5_010), set('s2', 1, 5_020)]);
    await database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: 8100 });

    const history = await loadExerciseHistory(database, 'bench');

    const bySession = new Map(history.sessions.map((entry) => [entry.session.id, entry.sets]));
    expect(bySession.get('s1')).toHaveLength(1);
    expect(bySession.get('s2')).toHaveLength(2);
    expect(history.bodyweights.map((entry) => entry.weightCentikg)).toEqual([8100]);
  });

  it('returns an archived exercise row', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench', { archivedAt: 123 }));
    await database.sessions.put(session('s1'));
    await database.sets.put(set('s1', 0, 10));

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.exercise?.archivedAt).toBe(123);
    expect(history.sessions).toHaveLength(1);
  });

  it('returns an undefined exercise and no sessions for an unknown id', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('s1'));
    await database.sets.put(set('s1', 0, 10));

    const history = await loadExerciseHistory(database, 'nope');

    expect(history.exercise).toBeUndefined();
    expect(history.sessions).toEqual([]);
  });

  it('returns the sets of a deleted exercise row', async () => {
    const database = freshDb();
    await database.sessions.put(session('s1'));
    await database.sets.put(set('s1', 0, 10));

    const history = await loadExerciseHistory(database, 'bench');

    expect(history.exercise).toBeUndefined();
    expect(history.sessions).toHaveLength(1);
  });

  it('writes nothing', async () => {
    const database = freshDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('s1'));
    await database.sets.put(set('s1', 0, 10));

    await loadExerciseHistory(database, 'bench');

    expect(await database.sets.count()).toBe(1);
    expect(await database.sessions.count()).toBe(1);
    expect(await database.exercises.count()).toBe(1);
  });
});

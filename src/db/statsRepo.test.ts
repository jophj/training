import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';
import { loadStatsInput } from './statsRepo';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function freshDb(): TrainingDb {
  const database = createDb(`stats-repo-${opened.length}-${Math.random()}`);
  opened.push(database);
  return database;
}

function exercise(id: string): Exercise {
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
  };
}

function session(id: string, localDate: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1_000,
    endedAt: 2_000,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function set(id: string, sessionId: string): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}:ex`,
    exerciseId: 'bench',
    index: 0,
    weightCentikg: 10_000,
    reps: 5,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: 1,
  };
}

async function seed(database: TrainingDb, sessions: Session[]): Promise<void> {
  await database.exercises.put(exercise('bench'));
  await database.sessions.bulkPut(sessions);
  await database.sets.bulkPut(sessions.map((entry) => set(`set-${entry.id}`, entry.id)));
}

describe('loadStatsInput', () => {
  it('includes a finished session dated exactly `from` and leaves out the day before', async () => {
    const database = freshDb();
    await seed(database, [session('edge', '2026-09-21'), session('before', '2026-09-20')]);

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.sessions.map((entry) => entry.id)).toEqual(['edge']);
    expect(input.sets.map((entry) => entry.sessionId)).toEqual(['edge']);
    expect(input.from).toBe('2026-09-21');
  });

  it('leaves out an active session and a session whose localDate is not a date, with their sets', async () => {
    const database = freshDb();
    await seed(database, [
      session('ok', '2026-12-01'),
      session('active', '2026-12-02', { status: 'active', endedAt: null }),
      session('garbage', 'garbage'),
      session('badday', '2026-02-30'),
    ]);

    const input = await loadStatsInput(database, '2000-01-01');

    expect(input.sessions.map((entry) => entry.id)).toEqual(['ok']);
    expect(input.sets.map((entry) => entry.sessionId)).toEqual(['ok']);
  });

  it('ignores active and invalid rows for the first and latest finished dates', async () => {
    const database = freshDb();
    await seed(database, [
      session('first', '2026-03-10'),
      session('last', '2026-12-01'),
      session('active-early', '2026-01-01', { status: 'active', endedAt: null }),
      session('active-late', '2026-12-31', { status: 'active', endedAt: null }),
      session('garbage', 'garbage'),
    ]);

    const input = await loadStatsInput(database, '2026-06-01');

    expect(input.firstFinishedDate).toBe('2026-03-10');
    expect(input.latestFinishedDate).toBe('2026-12-01');
  });

  it('reports the newest finished date before `from`', async () => {
    const database = freshDb();
    await seed(database, [
      session('a', '2026-05-01'),
      session('b', '2026-05-20'),
      session('c', '2026-09-21'),
      session('active', '2026-09-01', { status: 'active', endedAt: null }),
    ]);

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.lastFinishedBefore).toBe('2026-05-20');
  });

  it('reports no date before `from` when there is none', async () => {
    const database = freshDb();
    await seed(database, [session('only', '2026-12-01')]);

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.lastFinishedBefore).toBeNull();
    expect(input.firstFinishedDate).toBe('2026-12-01');
  });

  it('returns a session dated after the device date with its sets, as the latest finished date', async () => {
    const database = freshDb();
    await seed(database, [session('now', '2026-12-09'), session('future', '2026-12-20')]);

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.sessions.map((entry) => entry.id).sort()).toEqual(['future', 'now']);
    expect(input.sets.map((entry) => entry.sessionId).sort()).toEqual(['future', 'now']);
    expect(input.latestFinishedDate).toBe('2026-12-20');
  });

  it('answers an empty database with no rows and no dates', async () => {
    const database = freshDb();

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.sessions).toEqual([]);
    expect(input.sets).toEqual([]);
    expect(input.firstFinishedDate).toBeNull();
    expect(input.latestFinishedDate).toBeNull();
    expect(input.lastFinishedBefore).toBeNull();
  });

  it('returns every exercise and bodyweight', async () => {
    const database = freshDb();
    await seed(database, [session('s', '2026-12-01')]);
    await database.exercises.put(exercise('squat'));
    await database.bodyweights.put({
      id: 'bw1',
      measuredAt: new Date(2026, 10, 1).getTime(),
      weightCentikg: 8_000,
    });

    const input = await loadStatsInput(database, '2026-09-21');

    expect(input.exercises.map((entry) => entry.id).sort()).toEqual(['bench', 'squat']);
    expect(input.bodyweights).toHaveLength(1);
  });
});

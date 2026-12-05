import { afterEach, describe, expect, it } from 'vitest';
import { lastTimeSets } from './prefillRepo';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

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

function session(id: string, status: Session['status'], startedAt: number): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt,
    endedAt: status === 'finished' ? startedAt + 1000 : null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

/** A card `c-<sessionId>-<exerciseId>` of `sessionId` holding sets with the given indexes. */
async function addCard(
  database: TrainingDb,
  sessionId: string,
  exerciseId: string,
  loggedAt: number,
  indexes: readonly number[],
) {
  const cardId = `c-${sessionId}-${exerciseId}`;
  await database.sessionExercises.put({
    id: cardId,
    sessionId,
    exerciseId,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  const rows: SetEntry[] = indexes.map((index) => ({
    id: `${cardId}-${index}`,
    sessionId,
    sessionExerciseId: cardId,
    exerciseId,
    index,
    weightCentikg: 8000 + index * 250,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: loggedAt + index,
  }));
  await database.sets.bulkPut(rows);
}

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut([exercise('ex1'), exercise('ex2')]);
  return database;
}

describe('lastTimeSets', () => {
  it('is empty when the exercise was never done', async () => {
    const database = await freshDb();

    expect(await lastTimeSets(database, 'ex1', 'live')).toEqual([]);
  });

  it('returns the sets of the newest finished session, sorted by index', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('old', 'finished', 1000),
      session('new', 'finished', 5000),
    ]);
    await addCard(database, 'old', 'ex1', 1000, [0, 1, 2, 3]);
    // Logged out of index order on purpose.
    await addCard(database, 'new', 'ex1', 5000, [2, 0, 1]);

    const rows = await lastTimeSets(database, 'ex1', 'live');

    expect(rows.map((row) => row.index)).toEqual([0, 1, 2]);
    expect(rows.every((row) => row.sessionId === 'new')).toBe(true);
  });

  it('skips the excluded active session even when its sets are the newest', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('done', 'finished', 1000),
      session('live', 'active', 9000),
    ]);
    await addCard(database, 'done', 'ex1', 1000, [0, 1]);
    await addCard(database, 'live', 'ex1', 9000, [0, 1, 2]);

    const rows = await lastTimeSets(database, 'ex1', 'live');

    expect(rows.map((row) => row.sessionId)).toEqual(['done', 'done']);
  });

  it('skips a session that is not finished even when it is not the excluded one', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('done', 'finished', 1000),
      session('other', 'active', 9000),
    ]);
    await addCard(database, 'done', 'ex1', 1000, [0]);
    await addCard(database, 'other', 'ex1', 9000, [0]);

    const rows = await lastTimeSets(database, 'ex1', 'live');

    expect(rows.map((row) => row.sessionId)).toEqual(['done']);
  });

  it('ignores finished sessions that only contain other exercises', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('a', 'finished', 1000),
      session('b', 'finished', 5000),
    ]);
    await addCard(database, 'a', 'ex1', 1000, [0, 1]);
    await addCard(database, 'b', 'ex2', 5000, [0, 1, 2]);

    const rows = await lastTimeSets(database, 'ex1', 'live');

    expect(rows.map((row) => row.sessionId)).toEqual(['a', 'a']);
  });

  it('is empty when the only sets of the exercise are in the excluded session', async () => {
    const database = await freshDb();
    await database.sessions.put(session('live', 'active', 9000));
    await addCard(database, 'live', 'ex1', 9000, [0, 1]);

    expect(await lastTimeSets(database, 'ex1', 'live')).toEqual([]);
  });
});

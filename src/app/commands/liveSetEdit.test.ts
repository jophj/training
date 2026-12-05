import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Exercise, type SetEntry, type TrainingDb } from '../../db/schema';
import { createRestService } from '../rest/restService';
import { finishSession } from './finishSession';
import { deleteLiveSet, updateLiveSet } from './liveSetEdit';
import { logSet } from './logSet';
import { addSessionExercise } from './sessionExercises';
import { startSession } from './startSession';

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

async function openDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut([exercise('ex1'), exercise('ex2')]);
  return database;
}

/** Starts a session on ex1 and returns its id and first card id. */
async function begin(database: TrainingDb, startedAt = 1000) {
  const started = await startSession(
    database,
    { label: 'Push', exerciseId: 'ex1' },
    () => startedAt,
  );
  if (started.kind !== 'started') throw new Error('session did not start');
  const card = await database.sessionExercises.where('sessionId').equals(started.sessionId).first();
  if (!card) throw new Error('card missing');
  return { sessionId: started.sessionId, cardId: card.id };
}

async function log(
  database: TrainingDb,
  sessionId: string,
  sessionExerciseId: string,
  id: string,
  at: number,
  values: Partial<Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>> = {},
) {
  const outcome = await logSet(
    database,
    {
      id,
      sessionId,
      sessionExerciseId,
      weightCentikg: 8000,
      reps: 8,
      rirHalves: 4,
      kind: 'normal',
      ...values,
    },
    () => at,
  );
  if (outcome.kind !== 'logged') throw new Error(`set ${id} not logged`);
}

describe('updateLiveSet', () => {
  it('writes only the changed fields and never loggedAt, index or ids', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    const before = await database.sets.get('a');

    expect(await updateLiveSet(database, 'a', { reps: 10, kind: 'warmup' })).toEqual({
      kind: 'updated',
    });

    expect(await database.sets.get('a')).toEqual({ ...before, reps: 10, kind: 'warmup' });
  });

  it('returns unchanged for an empty or identical patch', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    const before = await database.sets.get('a');

    expect(await updateLiveSet(database, 'a', {})).toEqual({ kind: 'unchanged' });
    expect(await updateLiveSet(database, 'a', { reps: 8, weightCentikg: 8000 })).toEqual({
      kind: 'unchanged',
    });
    expect(await database.sets.get('a')).toEqual(before);
  });

  it.each([
    ['reps 0', { reps: 0 }],
    ['reps 2.5', { reps: 2.5 }],
    ['weightCentikg 50001', { weightCentikg: 50001 }],
    ['rirHalves 11', { rirHalves: 11 }],
  ])('refuses %s as invalid and writes nothing', async (_name, patch) => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    const before = await database.sets.get('a');

    expect(await updateLiveSet(database, 'a', patch)).toEqual({ kind: 'invalid' });
    expect(await database.sets.get('a')).toEqual(before);
  });

  it('returns not_found for an unknown id', async () => {
    const database = await openDb();
    expect(await updateLiveSet(database, 'nope', { reps: 9 })).toEqual({ kind: 'not_found' });
  });

  it('returns not_active for a set of a finished session and writes nothing', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    await finishSession(database, sessionId);
    const before = await database.sets.get('a');

    expect(await updateLiveSet(database, 'a', { reps: 9 })).toEqual({ kind: 'not_active' });
    expect(await database.sets.get('a')).toEqual(before);
  });

  it('leaves a stored rest timer row as it is', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    const set = await database.sets.get('a');
    if (!set) throw new Error('set missing');
    await createRestService({ database }).start(set);
    const before = await database.meta.get('restTimer');
    expect(before).toBeDefined();

    await updateLiveSet(database, 'a', { reps: 9 });

    expect(await database.meta.get('restTimer')).toEqual(before);
  });
});

describe('deleteLiveSet', () => {
  it('removes the middle set, renumbers the card and leaves the session active', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    const added = await addSessionExercise(database, sessionId, 'ex2');
    if (added.kind !== 'added') throw new Error('card not added');
    await log(database, sessionId, cardId, 'a', 5000);
    await log(database, sessionId, cardId, 'b', 6000);
    await log(database, sessionId, cardId, 'c', 7000);
    await log(database, sessionId, added.sessionExerciseId, 'x', 8000);
    await log(database, sessionId, added.sessionExerciseId, 'y', 9000);

    expect(await deleteLiveSet(database, 'b')).toEqual({ kind: 'deleted' });

    expect(await database.sets.get('b')).toBeUndefined();
    expect((await database.sets.get('a'))?.index).toBe(0);
    expect(await database.sets.get('c')).toMatchObject({ index: 1, loggedAt: 7000 });
    expect((await database.sets.get('x'))?.index).toBe(0);
    expect((await database.sets.get('y'))?.index).toBe(1);
    expect(await database.sessions.get(sessionId)).toMatchObject({
      status: 'active',
      endedAt: null,
    });
  });

  it('deleting the only set keeps the active session and its card', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);

    expect(await deleteLiveSet(database, 'a')).toEqual({ kind: 'deleted' });

    expect(await database.sets.count()).toBe(0);
    expect(await database.sessions.get(sessionId)).toMatchObject({
      status: 'active',
      endedAt: null,
    });
    expect(await database.sessionExercises.get(cardId)).toBeDefined();
  });

  it('returns not_found for an unknown id and for a second delete', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    await log(database, sessionId, cardId, 'b', 6000);

    expect(await deleteLiveSet(database, 'nope')).toEqual({ kind: 'not_found' });
    expect(await deleteLiveSet(database, 'a')).toEqual({ kind: 'deleted' });
    expect(await deleteLiveSet(database, 'a')).toEqual({ kind: 'not_found' });
    expect(await database.sets.count()).toBe(1);
  });

  it('returns not_active for a set of a finished session and writes nothing', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    await log(database, sessionId, cardId, 'b', 6000);
    await finishSession(database, sessionId);
    const before = await database.sets.toArray();

    expect(await deleteLiveSet(database, 'a')).toEqual({ kind: 'not_active' });
    expect(await database.sets.toArray()).toEqual(before);
  });

  it('leaves a stored rest timer row as it is', async () => {
    const database = await openDb();
    const { sessionId, cardId } = await begin(database);
    await log(database, sessionId, cardId, 'a', 5000);
    await log(database, sessionId, cardId, 'b', 6000);
    const set = await database.sets.get('b');
    if (!set) throw new Error('set missing');
    await createRestService({ database }).start(set);
    const before = await database.meta.get('restTimer');

    await deleteLiveSet(database, 'a');

    expect(await database.meta.get('restTimer')).toEqual(before);
  });
});

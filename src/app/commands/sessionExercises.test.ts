import { afterEach, describe, expect, it } from 'vitest';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
  type TrainingDb,
} from '../../db/schema';
import { logSet } from './logSet';
import { addSessionExercise, removeSessionExercise, swapSessionExercise } from './sessionExercises';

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

function session(id: string, status: Session['status']): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt: 1000,
    endedAt: status === 'finished' ? 2000 : null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function card(id: string, exerciseId: string, order: number, sessionId = 's1'): SessionExercise {
  return { id, sessionId, exerciseId, order, slotId: null, swappedFromExerciseId: null };
}

function setRow(
  id: string,
  sessionExerciseId: string,
  exerciseId: string,
  index: number,
): SetEntry {
  return {
    id,
    sessionId: 's1',
    sessionExerciseId,
    exerciseId,
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 5000 + index,
  };
}

/**
 * Active session `s1` with cards c0 (ex1), c1 (ex2), c2 (ex3) in that order; exercises ex1..ex4
 * exist. `s2` is a finished session with card f0 (ex1). Card c1 has two sets.
 */
async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut(['ex1', 'ex2', 'ex3', 'ex4'].map(exercise));
  await database.sessions.bulkPut([session('s1', 'active'), session('s2', 'finished')]);
  await database.sessionExercises.bulkPut([
    card('c0', 'ex1', 0),
    card('c1', 'ex2', 1),
    card('c2', 'ex3', 2),
    card('f0', 'ex1', 0, 's2'),
  ]);
  await database.sets.bulkPut([setRow('a', 'c1', 'ex2', 0), setRow('b', 'c1', 'ex2', 1)]);
  return database;
}

describe('addSessionExercise (SESS-06)', () => {
  it('appends the exercise at max order + 1 and returns the new card id', async () => {
    const database = await freshDb();

    const outcome = await addSessionExercise(database, 's1', 'ex4');

    expect(outcome.kind).toBe('added');
    if (outcome.kind !== 'added') return;
    const added = await database.sessionExercises.get(outcome.sessionExerciseId);
    expect(added).toMatchObject({
      sessionId: 's1',
      exerciseId: 'ex4',
      order: 3,
      slotId: null,
      swappedFromExerciseId: null,
    });
  });

  it('reports the existing card and adds nothing for an exercise already in the session', async () => {
    const database = await freshDb();

    const outcome = await addSessionExercise(database, 's1', 'ex2');

    expect(outcome).toEqual({ kind: 'already_in_session', sessionExerciseId: 'c1' });
    expect(await database.sessionExercises.where('sessionId').equals('s1').count()).toBe(3);
  });

  it('refuses a missing exercise and a finished session', async () => {
    const database = await freshDb();

    expect(await addSessionExercise(database, 's1', 'nope')).toEqual({ kind: 'not_found' });
    expect(await addSessionExercise(database, 's2', 'ex4')).toEqual({ kind: 'not_active' });
    expect(await database.sessionExercises.count()).toBe(4);
  });
});

describe('swapSessionExercise (SESS-07)', () => {
  it('swaps a card with zero sets in place and records the original exercise', async () => {
    const database = await freshDb();

    expect(await swapSessionExercise(database, 'c0', 'ex4')).toEqual({ kind: 'swapped' });

    expect(await database.sessionExercises.get('c0')).toEqual({
      id: 'c0',
      sessionId: 's1',
      exerciseId: 'ex4',
      order: 0,
      slotId: null,
      swappedFromExerciseId: 'ex1',
    });
  });

  it('keeps the first original through a second swap and clears it when swapped back', async () => {
    const database = await freshDb();

    await swapSessionExercise(database, 'c0', 'ex4');
    // A second hop needs an exercise that is neither a card nor the first swap target.
    await database.exercises.put(exercise('ex5'));
    expect(await swapSessionExercise(database, 'c0', 'ex5')).toEqual({ kind: 'swapped' });
    expect((await database.sessionExercises.get('c0'))?.swappedFromExerciseId).toBe('ex1');

    expect(await swapSessionExercise(database, 'c0', 'ex1')).toEqual({ kind: 'swapped' });
    const back = await database.sessionExercises.get('c0');
    expect(back?.exerciseId).toBe('ex1');
    expect(back?.swappedFromExerciseId).toBeNull();
  });

  it('returns unchanged and writes nothing for the same exercise', async () => {
    const database = await freshDb();

    expect(await swapSessionExercise(database, 'c0', 'ex1')).toEqual({ kind: 'unchanged' });

    expect((await database.sessionExercises.get('c0'))?.swappedFromExerciseId).toBeNull();
  });

  it('returns has_sets and writes nothing for a card with a logged set', async () => {
    const database = await freshDb();

    expect(await swapSessionExercise(database, 'c1', 'ex4')).toEqual({ kind: 'has_sets' });

    const unchanged = await database.sessionExercises.get('c1');
    expect(unchanged?.exerciseId).toBe('ex2');
    expect(unchanged?.swappedFromExerciseId).toBeNull();
  });

  it('returns already_in_session with the other card id and leaves the card unchanged', async () => {
    const database = await freshDb();

    expect(await swapSessionExercise(database, 'c0', 'ex3')).toEqual({
      kind: 'already_in_session',
      sessionExerciseId: 'c2',
    });

    expect((await database.sessionExercises.get('c0'))?.exerciseId).toBe('ex1');
  });

  it('returns not_found for a missing card or exercise and not_active for a finished session', async () => {
    const database = await freshDb();

    expect(await swapSessionExercise(database, 'missing', 'ex4')).toEqual({ kind: 'not_found' });
    expect(await swapSessionExercise(database, 'c0', 'nope')).toEqual({ kind: 'not_found' });
    expect(await swapSessionExercise(database, 'f0', 'ex4')).toEqual({ kind: 'not_active' });
    expect((await database.sessionExercises.get('f0'))?.exerciseId).toBe('ex1');
  });
});

describe('removeSessionExercise (SESS-08)', () => {
  it('deletes the card and its sets, returns the set count and renumbers the orders', async () => {
    const database = await freshDb();

    expect(await removeSessionExercise(database, 'c1')).toEqual({ kind: 'removed', sets: 2 });

    expect(await database.sessionExercises.get('c1')).toBeUndefined();
    expect(await database.sets.where('sessionExerciseId').equals('c1').count()).toBe(0);
    const rest = await database.sessionExercises.where('sessionId').equals('s1').sortBy('order');
    expect(rest.map((entry) => [entry.id, entry.order])).toEqual([
      ['c0', 0],
      ['c2', 1],
    ]);
  });

  it('removes a card with no sets and reports zero sets', async () => {
    const database = await freshDb();

    expect(await removeSessionExercise(database, 'c0')).toEqual({ kind: 'removed', sets: 0 });

    const rest = await database.sessionExercises.where('sessionId').equals('s1').sortBy('order');
    expect(rest.map((entry) => [entry.id, entry.order])).toEqual([
      ['c1', 0],
      ['c2', 1],
    ]);
    expect(await database.sets.count()).toBe(2);
  });

  it('returns not_found the second time (idempotent)', async () => {
    const database = await freshDb();

    await removeSessionExercise(database, 'c1');

    expect(await removeSessionExercise(database, 'c1')).toEqual({ kind: 'not_found' });
    expect(await database.sessionExercises.where('sessionId').equals('s1').count()).toBe(2);
  });

  it('returns not_active and deletes nothing for a finished session', async () => {
    const database = await freshDb();

    expect(await removeSessionExercise(database, 'f0')).toEqual({ kind: 'not_active' });

    expect(await database.sessionExercises.get('f0')).toBeDefined();
  });

  it('leaves no orphan set: logSet for a removed card returns not_found', async () => {
    const database = await freshDb();

    await removeSessionExercise(database, 'c1');
    const outcome = await logSet(database, {
      id: 'late',
      sessionId: 's1',
      sessionExerciseId: 'c1',
      weightCentikg: 8000,
      reps: 8,
      rirHalves: 4,
      kind: 'normal',
    });

    expect(outcome).toEqual({ kind: 'not_found' });
    expect(await database.sets.get('late')).toBeUndefined();
  });
});

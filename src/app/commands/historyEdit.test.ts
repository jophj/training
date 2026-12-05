import { afterEach, describe, expect, it } from 'vitest';
import { findBaseline } from '../../db/comparisonRepo';
import { lastTimeSets } from '../../db/prefillRepo';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
  type TrainingDb,
} from '../../db/schema';
import {
  addSetToPastSession,
  changeSessionExerciseExercise,
  deleteSession,
  deleteSessionExercise,
  deleteSet,
  renameSessionLabel,
  updateSet,
} from './historyEdit';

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

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1000,
    endedAt: 2000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function card(id: string, sessionId: string, exerciseId: string, order = 0): SessionExercise {
  return { id, sessionId, exerciseId, order, slotId: null, swappedFromExerciseId: null };
}

function setRow(
  id: string,
  patch: Partial<SetEntry> & Pick<SetEntry, 'sessionId' | 'sessionExerciseId'>,
): SetEntry {
  return {
    exerciseId: 'E',
    index: 0,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 1000,
    ...patch,
    id,
  };
}

async function openDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut([exercise('E'), exercise('F')]);
  return database;
}

/**
 * Finished sessions P1 (older, startedAt 1000) and P2 (newer, startedAt 5000), both with exercise
 * E under the label 'Push'. P2 holds two sets of 80 kg x 8.
 */
async function twoFinished(): Promise<TrainingDb> {
  const database = await openDb();
  await database.sessions.bulkPut([
    session('P1', { startedAt: 1000, endedAt: 1100 }),
    session('P2', { startedAt: 5000, endedAt: 5100 }),
  ]);
  await database.sessionExercises.bulkPut([card('c1', 'P1', 'E'), card('c2', 'P2', 'E')]);
  await database.sets.bulkPut([
    setRow('p1s0', { sessionId: 'P1', sessionExerciseId: 'c1', index: 0, loggedAt: 1100 }),
    setRow('p2s0', { sessionId: 'P2', sessionExerciseId: 'c2', index: 0, loggedAt: 5050 }),
    setRow('p2s1', { sessionId: 'P2', sessionExerciseId: 'c2', index: 1, loggedAt: 5100 }),
  ]);
  return database;
}

describe('updateSet', () => {
  it('shows an edit of a past set in the next prefill and the next volume baseline', async () => {
    const database = await twoFinished();

    const outcome = await updateSet(database, 'p2s0', { weightCentikg: 8250 });

    expect(outcome).toEqual({ kind: 'updated' });
    const last = await lastTimeSets(database, 'E', 'none');
    expect(last.map((entry) => entry.sessionId)).toEqual(['P2', 'P2']);
    expect(last[0]?.weightCentikg).toBe(8250);
    const baseline = await findBaseline(database, 'push', 'none');
    expect(baseline?.session.id).toBe('P2');
    expect(baseline?.sets.find((entry) => entry.id === 'p2s0')?.weightCentikg).toBe(8250);
    const edited = await database.sets.get('p2s0');
    expect(edited?.loggedAt).toBe(5050);
    expect(edited?.index).toBe(0);
    expect(edited?.exerciseId).toBe('E');
  });

  it('refuses a set of the active session and leaves its value alone', async () => {
    const database = await twoFinished();
    await database.sessions.update('P2', { status: 'active', endedAt: null });

    const outcome = await updateSet(database, 'p2s0', { weightCentikg: 9000 });

    expect(outcome).toEqual({ kind: 'session_active' });
    expect((await database.sets.get('p2s0'))?.weightCentikg).toBe(8000);
  });

  it('returns not_found for a missing set', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'nope', { reps: 5 })).toEqual({ kind: 'not_found' });
  });

  it('returns invalid and writes nothing for an out-of-range or off-grid value', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'p2s0', { reps: 0 })).toEqual({ kind: 'invalid' });
    expect(await updateSet(database, 'p2s0', { reps: 2.5 })).toEqual({ kind: 'invalid' });
    expect(await updateSet(database, 'p2s0', { weightCentikg: 50001 })).toEqual({
      kind: 'invalid',
    });
    expect(await updateSet(database, 'p2s0', { rirHalves: 11 })).toEqual({ kind: 'invalid' });
    expect((await database.sets.get('p2s0'))?.reps).toBe(8);
  });

  it('returns unchanged for an empty or identical patch', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'p2s0', {})).toEqual({ kind: 'unchanged' });
    expect(await updateSet(database, 'p2s0', { reps: 8, weightCentikg: 8000 })).toEqual({
      kind: 'unchanged',
    });
  });

  it('patches only the given fields', async () => {
    const database = await twoFinished();

    await updateSet(database, 'p2s1', { kind: 'warmup', rirHalves: 2 });

    const row = await database.sets.get('p2s1');
    expect(row).toEqual(
      setRow('p2s1', {
        sessionId: 'P2',
        sessionExerciseId: 'c2',
        index: 1,
        loggedAt: 5100,
        kind: 'warmup',
        rirHalves: 2,
      }),
    );
  });
});

function newSet(id: string, patch: Partial<Parameters<typeof addSetToPastSession>[1]> = {}) {
  return {
    id,
    sessionExerciseId: 'c1',
    weightCentikg: 10000,
    reps: 5,
    rirHalves: 2,
    kind: 'normal' as const,
    ...patch,
  };
}

describe('addSetToPastSession', () => {
  it('appends after the highest index with that set loggedAt and the card exercise', async () => {
    const database = await twoFinished();

    const outcome = await addSetToPastSession(database, newSet('n1'));

    expect(outcome).toEqual({ kind: 'added', index: 1 });
    expect(await database.sets.get('n1')).toEqual({
      id: 'n1',
      sessionId: 'P1',
      sessionExerciseId: 'c1',
      exerciseId: 'E',
      index: 1,
      weightCentikg: 10000,
      reps: 5,
      rirHalves: 2,
      kind: 'normal',
      loggedAt: 1100,
    });
    expect((await database.sessions.get('P1'))?.endedAt).toBe(1100);
  });

  it('keeps the newer session as last time (a set added to an older one is not stamped now)', async () => {
    const database = await twoFinished();

    await addSetToPastSession(database, newSet('n1'));

    const last = await lastTimeSets(database, 'E', 'none');
    expect(last.map((entry) => entry.sessionId)).toEqual(['P2', 'P2']);
  });

  it('stamps session.startedAt on a card with no sets and recomputes endedAt', async () => {
    const database = await twoFinished();
    await database.sessionExercises.put(card('c3', 'P1', 'F', 1));
    await database.sessions.update('P1', { endedAt: 9999 });

    const outcome = await addSetToPastSession(database, newSet('n1', { sessionExerciseId: 'c3' }));

    expect(outcome).toEqual({ kind: 'added', index: 0 });
    const row = await database.sets.get('n1');
    expect(row?.loggedAt).toBe(1000);
    expect(row?.exerciseId).toBe('F');
    expect((await database.sessions.get('P1'))?.endedAt).toBe(1100);
    expect((await database.sessions.get('P1'))?.durationSeconds).toBe(0);
  });

  it('returns duplicate for an existing id and invalid for a bad value', async () => {
    const database = await twoFinished();

    expect(await addSetToPastSession(database, newSet('p1s0'))).toEqual({ kind: 'duplicate' });
    expect(await addSetToPastSession(database, newSet('n1', { reps: 51 }))).toEqual({
      kind: 'invalid',
    });
    expect(await database.sets.get('n1')).toBeUndefined();
    expect(await database.sets.count()).toBe(3);
  });

  it('returns not_found for a missing card', async () => {
    const database = await twoFinished();

    expect(await addSetToPastSession(database, newSet('n1', { sessionExerciseId: 'zz' }))).toEqual({
      kind: 'not_found',
    });
  });
});

/** Session P3 (finished) with card k1 (exercise E, sets 0..2 at 100/200/300) and card k2 (F, one set at 250). */
async function threeSetCard(): Promise<TrainingDb> {
  const database = await openDb();
  await database.sessions.put(session('P3', { startedAt: 50, endedAt: 300 }));
  await database.sessionExercises.bulkPut([card('k1', 'P3', 'E', 0), card('k2', 'P3', 'F', 1)]);
  await database.sets.bulkPut([
    setRow('s0', { sessionId: 'P3', sessionExerciseId: 'k1', index: 0, loggedAt: 100 }),
    setRow('s1', { sessionId: 'P3', sessionExerciseId: 'k1', index: 1, loggedAt: 200 }),
    setRow('s2', { sessionId: 'P3', sessionExerciseId: 'k1', index: 2, loggedAt: 300 }),
    setRow('t0', { sessionId: 'P3', sessionExerciseId: 'k2', exerciseId: 'F', loggedAt: 250 }),
  ]);
  return database;
}

describe('deleteSet', () => {
  it('renumbers the remaining sets of the card 0..n-1', async () => {
    const database = await threeSetCard();

    expect(await deleteSet(database, 's1')).toEqual({ kind: 'deleted' });

    const rows = await database.sets.where('sessionExerciseId').equals('k1').sortBy('index');
    expect(rows.map((row) => [row.id, row.index])).toEqual([
      ['s0', 0],
      ['s2', 1],
    ]);
  });

  it('sets endedAt to the max loggedAt of the remaining sets of the session', async () => {
    const database = await threeSetCard();

    await deleteSet(database, 's2');

    expect((await database.sessions.get('P3'))?.endedAt).toBe(250);
  });

  it('moves durationSeconds with endedAt when the last set of a long session goes', async () => {
    const database = await openDb();
    await database.sessions.put(
      session('L1', { startedAt: 0, endedAt: 3_600_000, durationSeconds: 3600 }),
    );
    await database.sessionExercises.put(card('lk', 'L1', 'E', 0));
    await database.sets.bulkPut([
      setRow('l0', { sessionId: 'L1', sessionExerciseId: 'lk', index: 0, loggedAt: 1_800_000 }),
      setRow('l1', { sessionId: 'L1', sessionExerciseId: 'lk', index: 1, loggedAt: 3_600_000 }),
    ]);

    await deleteSet(database, 'l1');

    expect(await database.sessions.get('L1')).toMatchObject({
      endedAt: 1_800_000,
      durationSeconds: 1800,
    });
  });

  it('repairs a null or wrong durationSeconds while endedAt stays as it was', async () => {
    const database = await threeSetCard();
    await database.sessions.update('P3', { endedAt: 300, durationSeconds: null });

    await deleteSet(database, 's0');

    expect(await database.sessions.get('P3')).toMatchObject({
      endedAt: 300,
      durationSeconds: 0,
    });
    await database.sessions.update('P3', { durationSeconds: 9999 });

    await deleteSet(database, 's1');

    expect((await database.sessions.get('P3'))?.durationSeconds).toBe(0);
  });

  it('deletes the session, its cards and its sets when the only set goes', async () => {
    const database = await openDb();
    await database.sessions.put(session('P4', { startedAt: 50, endedAt: 100 }));
    await database.sessionExercises.bulkPut([card('z1', 'P4', 'E', 0), card('z2', 'P4', 'F', 1)]);
    await database.sets.put(setRow('only', { sessionId: 'P4', sessionExerciseId: 'z1' }));

    expect(await deleteSet(database, 'only')).toEqual({ kind: 'session_deleted' });

    expect(await database.sessions.get('P4')).toBeUndefined();
    expect(await database.sessionExercises.where('sessionId').equals('P4').count()).toBe(0);
    expect(await database.sets.where('sessionId').equals('P4').count()).toBe(0);
  });

  it('returns not_found for a missing set and for a replayed delete', async () => {
    const database = await threeSetCard();

    expect(await deleteSet(database, 'nope')).toEqual({ kind: 'not_found' });
    await deleteSet(database, 's0');
    expect(await deleteSet(database, 's0')).toEqual({ kind: 'not_found' });
  });
});

describe('changeSessionExerciseExercise', () => {
  async function swappable(): Promise<TrainingDb> {
    const database = await twoFinished();
    await database.sessionExercises.update('c2', { slotId: 'slot1', swappedFromExerciseId: 'G' });
    return database;
  }

  it('rewrites the card and every set, keeping slotId and swappedFromExerciseId', async () => {
    const database = await swappable();

    expect(await changeSessionExerciseExercise(database, 'c2', 'F')).toEqual({ kind: 'changed' });

    expect(await database.sessionExercises.get('c2')).toEqual({
      id: 'c2',
      sessionId: 'P2',
      exerciseId: 'F',
      order: 0,
      slotId: 'slot1',
      swappedFromExerciseId: 'G',
    });
    const rows = await database.sets.where('sessionExerciseId').equals('c2').toArray();
    expect(rows.map((row) => row.exerciseId)).toEqual(['F', 'F']);
  });

  it('makes lastTimeSets find the moved sets under the new exercise', async () => {
    const database = await swappable();

    await changeSessionExerciseExercise(database, 'c2', 'F');

    const last = await lastTimeSets(database, 'F', 'none');
    expect(last.map((entry) => entry.id)).toEqual(['p2s0', 'p2s1']);
    const old = await lastTimeSets(database, 'E', 'none');
    expect(old.map((entry) => entry.sessionId)).toEqual(['P1']);
  });

  it('refuses an exercise already on another card of the session', async () => {
    const database = await swappable();
    await database.sessionExercises.put(card('c4', 'P2', 'F', 1));

    expect(await changeSessionExerciseExercise(database, 'c2', 'F')).toEqual({
      kind: 'already_in_session',
    });
    expect((await database.sessionExercises.get('c2'))?.exerciseId).toBe('E');
  });

  it('refuses an unknown exercise and a missing card, and ignores the same exercise', async () => {
    const database = await swappable();

    expect(await changeSessionExerciseExercise(database, 'c2', 'nope')).toEqual({
      kind: 'exercise_not_found',
    });
    expect(await changeSessionExerciseExercise(database, 'zz', 'F')).toEqual({
      kind: 'not_found',
    });
    expect(await changeSessionExerciseExercise(database, 'c2', 'E')).toEqual({
      kind: 'unchanged',
    });
  });
});

describe('deleteSessionExercise', () => {
  it('deletes the card and its sets, renumbers the cards and recomputes endedAt', async () => {
    const database = await threeSetCard();
    await database.sessionExercises.put(card('k3', 'P3', 'G', 2));

    expect(await deleteSessionExercise(database, 'k1')).toEqual({ kind: 'deleted' });

    expect(await database.sets.where('sessionExerciseId').equals('k1').count()).toBe(0);
    const cards = await database.sessionExercises.where('sessionId').equals('P3').sortBy('order');
    expect(cards.map((entry) => [entry.id, entry.order])).toEqual([
      ['k2', 0],
      ['k3', 1],
    ]);
    expect((await database.sessions.get('P3'))?.endedAt).toBe(250);
    // startedAt 50, endedAt 250: 200 ms is 0 whole seconds.
    expect((await database.sessions.get('P3'))?.durationSeconds).toBe(0);
  });

  it('moves durationSeconds with endedAt when the removed card held the last set', async () => {
    const database = await openDb();
    await database.sessions.put(
      session('L2', { startedAt: 0, endedAt: 7_200_000, durationSeconds: 7200 }),
    );
    await database.sessionExercises.bulkPut([card('m1', 'L2', 'E', 0), card('m2', 'L2', 'F', 1)]);
    await database.sets.bulkPut([
      setRow('a0', { sessionId: 'L2', sessionExerciseId: 'm1', loggedAt: 600_000 }),
      setRow('a1', {
        sessionId: 'L2',
        sessionExerciseId: 'm2',
        exerciseId: 'F',
        loggedAt: 7_200_000,
      }),
    ]);

    expect(await deleteSessionExercise(database, 'm2')).toEqual({ kind: 'deleted' });

    expect(await database.sessions.get('L2')).toMatchObject({
      endedAt: 600_000,
      durationSeconds: 600,
    });
  });

  it('deletes the session when the card held every set', async () => {
    const database = await twoFinished();

    expect(await deleteSessionExercise(database, 'c1')).toEqual({ kind: 'session_deleted' });

    expect(await database.sessions.get('P1')).toBeUndefined();
    expect(await database.sets.where('sessionId').equals('P1').count()).toBe(0);
    expect(await database.sessionExercises.where('sessionId').equals('P1').count()).toBe(0);
  });

  it('deletes only a zero-set card of a session that has other sets', async () => {
    const database = await threeSetCard();
    await database.sessionExercises.put(card('k3', 'P3', 'G', 2));

    expect(await deleteSessionExercise(database, 'k3')).toEqual({ kind: 'deleted' });

    expect(await database.sessions.get('P3')).toBeDefined();
    expect(await database.sets.where('sessionId').equals('P3').count()).toBe(4);
  });

  it('never deletes the session for a zero-set card when the session has no sets at all', async () => {
    const database = await openDb();
    await database.sessions.put(session('P5'));
    await database.sessionExercises.put(card('e1', 'P5', 'E'));

    expect(await deleteSessionExercise(database, 'e1')).toEqual({ kind: 'deleted' });

    expect(await database.sessions.get('P5')).toBeDefined();
  });

  it('returns not_found for a missing card', async () => {
    const database = await threeSetCard();

    expect(await deleteSessionExercise(database, 'zz')).toEqual({ kind: 'not_found' });
  });
});

describe('renameSessionLabel', () => {
  it('stores the casing of the newest other session with the same key', async () => {
    const database = await twoFinished();
    await database.sessions.put(
      session('P6', { label: 'Pull', labelKey: 'pull', startedAt: 9000 }),
    );

    const outcome = await renameSessionLabel(database, 'P6', ' pUSH ');

    expect(outcome).toEqual({ kind: 'renamed', label: 'Push' });
    const row = await database.sessions.get('P6');
    expect(row?.label).toBe('Push');
    expect(row?.labelKey).toBe('push');
  });

  it('never lets the renamed session own row decide the casing', async () => {
    const database = await twoFinished();
    await database.sessions.update('P2', { label: 'PUSH' });

    const outcome = await renameSessionLabel(database, 'P2', 'push');

    expect(outcome).toEqual({ kind: 'renamed', label: 'Push' });
  });

  it('keeps the typed casing when no other session has the key', async () => {
    const database = await twoFinished();

    expect(await renameSessionLabel(database, 'P2', '  Legs   Day ')).toEqual({
      kind: 'renamed',
      label: 'Legs Day',
    });
    expect((await database.sessions.get('P2'))?.labelKey).toBe('legs day');
  });

  it('refuses an empty label and returns unchanged for the same label', async () => {
    const database = await twoFinished();

    expect(await renameSessionLabel(database, 'P2', '   ')).toEqual({ kind: 'invalid_label' });
    expect(await renameSessionLabel(database, 'P2', 'Push')).toEqual({ kind: 'unchanged' });
    expect((await database.sessions.get('P2'))?.label).toBe('Push');
  });

  it('returns not_found for a missing session', async () => {
    const database = await twoFinished();

    expect(await renameSessionLabel(database, 'zz', 'Legs')).toEqual({ kind: 'not_found' });
  });
});

describe('deleteSession', () => {
  it('removes the sets, the cards and the session row', async () => {
    const database = await twoFinished();

    expect(await deleteSession(database, 'P2')).toEqual({ kind: 'deleted' });

    expect(await database.sessions.get('P2')).toBeUndefined();
    expect(await database.sessionExercises.where('sessionId').equals('P2').count()).toBe(0);
    expect(await database.sets.where('sessionId').equals('P2').count()).toBe(0);
    expect(await database.sessions.get('P1')).toBeDefined();
  });

  it('returns not_found for a missing session and for a replayed delete', async () => {
    const database = await twoFinished();

    await deleteSession(database, 'P2');
    expect(await deleteSession(database, 'P2')).toEqual({ kind: 'not_found' });
  });
});

describe('the live session', () => {
  it('is refused by all seven commands with nothing written', async () => {
    const database = await twoFinished();
    await database.sessions.update('P2', { status: 'active', endedAt: null });
    const before = {
      sessions: await database.sessions.toArray(),
      cards: await database.sessionExercises.toArray(),
      sets: await database.sets.toArray(),
    };

    const outcomes = [
      await updateSet(database, 'p2s0', { reps: 9 }),
      await addSetToPastSession(database, newSet('n1', { sessionExerciseId: 'c2' })),
      await deleteSet(database, 'p2s0'),
      await changeSessionExerciseExercise(database, 'c2', 'F'),
      await deleteSessionExercise(database, 'c2'),
      await renameSessionLabel(database, 'P2', 'Legs'),
      await deleteSession(database, 'P2'),
    ];

    expect(outcomes.map((outcome) => outcome.kind)).toEqual(Array(7).fill('session_active'));
    expect(await database.sessions.toArray()).toEqual(before.sessions);
    expect(await database.sessionExercises.toArray()).toEqual(before.cards);
    expect(await database.sets.toArray()).toEqual(before.sets);
  });
});

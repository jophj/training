import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Session, type SessionExercise, type TrainingDb } from '../../db/schema';
import { reorderSessionExercises } from './reorderSessionExercises';

const opened: TrainingDb[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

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
    sourceTemplateId: status === 'active' ? 'tpl' : null,
    baseSlots:
      status === 'active'
        ? [
            { slotId: 'slot-a', exerciseId: 'ex-a' },
            { slotId: 'slot-b', exerciseId: 'ex-b' },
            { slotId: 'slot-c', exerciseId: 'ex-c' },
          ]
        : null,
    baseTemplateUpdatedAt: status === 'active' ? 500 : null,
    durationSeconds: null,
  };
}

function card(id: string, order: number, slotId: string | null, sessionId = 's1'): SessionExercise {
  return {
    id,
    sessionId,
    exerciseId: `ex-${id}`,
    order,
    slotId,
    swappedFromExerciseId: null,
  };
}

async function open(status: Session['status'] = 'active') {
  const database = createDb(`reorder-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.sessions.put(session('s1', status));
  await database.sessionExercises.bulkPut([
    card('a', 0, 'slot-a'),
    card('b', 1, 'slot-b'),
    card('c', 2, 'slot-c'),
  ]);
  return database;
}

async function stored(database: TrainingDb) {
  const rows = await database.sessionExercises.where('sessionId').equals('s1').sortBy('order');
  return rows.map((row) => [row.id, row.order]);
}

describe('reorderSessionExercises', () => {
  it('rewrites the order of an active session to 0..n-1 in the given sequence', async () => {
    const database = await open();
    expect(await reorderSessionExercises(database, 's1', ['c', 'a', 'b'])).toEqual({
      kind: 'reordered',
    });
    expect(await stored(database)).toEqual([
      ['c', 0],
      ['a', 1],
      ['b', 2],
    ]);
  });

  it('never touches slotId, baseSlots or the other card fields', async () => {
    const database = await open();
    const cardsBefore = await database.sessionExercises.orderBy('id').toArray();
    const sessionBefore = await database.sessions.get('s1');

    await reorderSessionExercises(database, 's1', ['c', 'a', 'b']);

    const cardsAfter = await database.sessionExercises.orderBy('id').toArray();
    expect(cardsAfter.map(({ order: _order, ...rest }) => rest)).toEqual(
      cardsBefore.map(({ order: _order, ...rest }) => rest),
    );
    expect(JSON.stringify(await database.sessions.get('s1'))).toBe(JSON.stringify(sessionBefore));
  });

  it('refuses a finished session as not_active and writes nothing', async () => {
    const database = await open('finished');
    expect(await reorderSessionExercises(database, 's1', ['c', 'a', 'b'])).toEqual({
      kind: 'not_active',
    });
    expect(await stored(database)).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
  });

  it('refuses a session that does not exist as not_active', async () => {
    const database = await open();
    expect(await reorderSessionExercises(database, 'missing', ['a'])).toEqual({
      kind: 'not_active',
    });
  });

  it.each([
    ['one card missing', ['a', 'b']],
    ['an extra id', ['a', 'b', 'c', 'd']],
    ['a duplicate in place of a card', ['a', 'b', 'b']],
    ['an id of another session', ['a', 'b', 'x']],
    ['an empty list', []],
  ])('answers mismatch and writes nothing for %s', async (_name, ids) => {
    const database = await open();
    expect(await reorderSessionExercises(database, 's1', ids)).toEqual({ kind: 'mismatch' });
    expect(await stored(database)).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
  });

  it('answers unchanged without a write when the order already matches', async () => {
    const database = await open();
    const update = vi.spyOn(database.sessionExercises, 'update');
    expect(await reorderSessionExercises(database, 's1', ['a', 'b', 'c'])).toEqual({
      kind: 'unchanged',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('sorts imported cards with tied orders by id and writes 0 and 1 on a reorder', async () => {
    const database = createDb(`reorder-ties-${Math.random().toString(36).slice(2)}`);
    opened.push(database);
    await database.sessions.put(session('s1', 'active'));
    await database.sessionExercises.bulkPut([card('y', 0, null), card('x', 0, null)]);

    expect(await reorderSessionExercises(database, 's1', ['y', 'x'])).toEqual({
      kind: 'reordered',
    });
    expect(await stored(database)).toEqual([
      ['y', 0],
      ['x', 1],
    ]);
  });

  it('only rewrites the cards whose order changes', async () => {
    const database = await open();
    const update = vi.spyOn(database.sessionExercises, 'update');
    await reorderSessionExercises(database, 's1', ['a', 'c', 'b']);
    expect(update.mock.calls.map(([id]) => id).sort()).toEqual(['b', 'c']);
  });

  it('answers failed when the transaction rejects, logging only the error name', async () => {
    const database = await open();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(database.sessionExercises, 'update').mockRejectedValue(new Error('secret value'));
    expect(await reorderSessionExercises(database, 's1', ['c', 'a', 'b'])).toEqual({
      kind: 'failed',
    });
    expect(warn).toHaveBeenCalledWith('Exercises could not be reordered:', 'Error');
    expect(await stored(database)).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
  });
});

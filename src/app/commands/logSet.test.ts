import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Exercise, type Session, type TrainingDb } from '../../db/schema';
import { type LogSetInput, logSet } from './logSet';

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

/** An active session `s1` with card `c1` (exercise ex1), plus a second session `s2` with card `c2`. */
async function freshDb(status: Session['status'] = 'active'): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut([exercise('ex1'), exercise('ex2')]);
  await database.sessions.bulkPut([session('s1', status), session('s2', 'active')]);
  await database.sessionExercises.bulkPut([
    {
      id: 'c1',
      sessionId: 's1',
      exerciseId: 'ex1',
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    },
    {
      id: 'c2',
      sessionId: 's2',
      exerciseId: 'ex2',
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    },
  ]);
  return database;
}

function input(id: string, patch: Partial<LogSetInput> = {}): LogSetInput {
  return {
    id,
    sessionId: 's1',
    sessionExerciseId: 'c1',
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    ...patch,
  };
}

describe('logSet', () => {
  it('writes one set with the card denormalised and the time stamped', async () => {
    const database = await freshDb();

    const outcome = await logSet(database, input('a'), () => 5000);

    expect(outcome.kind).toBe('logged');
    expect(await database.sets.get('a')).toEqual({
      id: 'a',
      sessionId: 's1',
      sessionExerciseId: 'c1',
      exerciseId: 'ex1',
      index: 0,
      weightCentikg: 8000,
      reps: 8,
      rirHalves: 4,
      kind: 'normal',
      loggedAt: 5000,
    });
  });

  it('numbers three logs in a row 0, 1, 2', async () => {
    const database = await freshDb();

    await logSet(database, input('a'));
    await logSet(database, input('b'));
    await logSet(database, input('c'));

    const rows = await database.sets.where('sessionExerciseId').equals('c1').sortBy('index');
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2]);
  });

  it('gives two simultaneous logs for one card the indexes 0 and 1', async () => {
    const database = await freshDb();

    const [first, second] = await Promise.all([
      logSet(database, input('a')),
      logSet(database, input('b')),
    ]);

    expect(first.kind).toBe('logged');
    expect(second.kind).toBe('logged');
    const rows = await database.sets.toArray();
    expect(rows.map((row) => row.index).sort()).toEqual([0, 1]);
  });

  it('returns duplicate and writes nothing for a reused id', async () => {
    const database = await freshDb();
    await logSet(database, input('a'));

    const outcome = await logSet(database, input('a', { reps: 12 }));

    expect(outcome.kind).toBe('duplicate');
    expect(await database.sets.count()).toBe(1);
    expect((await database.sets.get('a'))?.reps).toBe(8);
  });

  it('returns not_active for a finished session', async () => {
    const database = await freshDb('finished');

    const outcome = await logSet(database, input('a'));

    expect(outcome.kind).toBe('not_active');
    expect(await database.sets.count()).toBe(0);
  });

  it('returns not_found for a card that belongs to another session', async () => {
    const database = await freshDb();

    const outcome = await logSet(database, input('a', { sessionExerciseId: 'c2' }));

    expect(outcome.kind).toBe('not_found');
    expect(await database.sets.count()).toBe(0);
  });

  it('returns not_found for a card that does not exist', async () => {
    const database = await freshDb();

    const outcome = await logSet(database, input('a', { sessionExerciseId: 'gone' }));

    expect(outcome.kind).toBe('not_found');
  });

  it.each([
    ['reps 0', { reps: 0 }],
    ['reps 51', { reps: 51 }],
    ['reps 7.5', { reps: 7.5 }],
    ['rirHalves 11', { rirHalves: 11 }],
    ['rirHalves -1', { rirHalves: -1 }],
    ['weightCentikg 50001', { weightCentikg: 50001 }],
    ['weightCentikg -250', { weightCentikg: -250 }],
    ['weightCentikg NaN', { weightCentikg: Number.NaN }],
  ] satisfies Array<[string, Partial<LogSetInput>]>)(
    'returns invalid for %s',
    async (_name, patch) => {
      const database = await freshDb();

      const outcome = await logSet(database, input('a', patch));

      expect(outcome.kind).toBe('invalid');
      expect(await database.sets.count()).toBe(0);
    },
  );

  it('returns invalid for an unknown kind', async () => {
    const database = await freshDb();

    const outcome = await logSet(
      database,
      input('a', { kind: 'superset' as unknown as LogSetInput['kind'] }),
    );

    expect(outcome.kind).toBe('invalid');
  });

  it('accepts the range edges', async () => {
    const database = await freshDb();

    const low = await logSet(database, input('a', { weightCentikg: 0, reps: 1, rirHalves: 0 }));
    const high = await logSet(
      database,
      input('b', { weightCentikg: 50000, reps: 50, rirHalves: 10, kind: 'drop' }),
    );

    expect(low.kind).toBe('logged');
    expect(high.kind).toBe('logged');
  });
});

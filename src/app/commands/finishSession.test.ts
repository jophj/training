import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Session, type SetEntry, type TrainingDb } from '../../db/schema';
import { finishSession } from './finishSession';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`finish-${crypto.randomUUID()}`);
  opened.push(database);
  await database.open();
  return database;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

function session(id: string, status: Session['status'] = 'active'): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt: 1_000,
    endedAt: status === 'finished' ? 1_500 : null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
}

function set(id: string, sessionId: string, index: number, loggedAt: number): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-se0`,
    exerciseId: 'ex1',
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

async function seed(database: TrainingDb, id: string, status: Session['status'], times: number[]) {
  await database.sessions.put(session(id, status));
  await database.sessionExercises.put({
    id: `${id}-se0`,
    sessionId: id,
    exerciseId: 'ex1',
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await database.sets.bulkPut(
    times.map((time, index) => set(`${id}-set${index}`, id, index, time)),
  );
}

describe('finishSession', () => {
  it('finishes at the last set and keeps the cards and sets', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [5_000, 9_000]);

    const outcome = await finishSession(database, 's1');

    expect(outcome).toEqual({ kind: 'finished', endedAt: 9_000, appliedChanges: 0 });
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'finished', endedAt: 9_000 });
    expect(await database.sessionExercises.count()).toBe(1);
    expect(await database.sets.count()).toBe(2);
  });

  it('ends at the largest loggedAt even when a later index has an earlier loggedAt', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [9_000, 5_000, 7_000]);

    expect(await finishSession(database, 's1')).toEqual({
      kind: 'finished',
      endedAt: 9_000,
      appliedChanges: 0,
    });
  });

  it('returns not_active for a finished session and changes nothing', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'finished', [1_200]);

    expect(await finishSession(database, 's1')).toEqual({ kind: 'not_active' });
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'finished', endedAt: 1_500 });
    expect(await database.sets.count()).toBe(1);
  });

  it('returns not_active for a session that does not exist', async () => {
    const database = await freshDb();

    expect(await finishSession(database, 'missing')).toEqual({ kind: 'not_active' });
  });

  it('discards a session with zero sets and leaves no session or card rows', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', []);
    await seed(database, 's2', 'finished', [1_200]);

    expect(await finishSession(database, 's1')).toEqual({ kind: 'discarded' });

    expect(await database.sessions.get('s1')).toBeUndefined();
    expect(await database.sessionExercises.where('sessionId').equals('s1').count()).toBe(0);
    // Another session is untouched.
    expect(await database.sessions.get('s2')).toBeTruthy();
    expect(await database.sessionExercises.where('sessionId').equals('s2').count()).toBe(1);
    expect(await database.sets.count()).toBe(1);
  });
});

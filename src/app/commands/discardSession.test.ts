import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAllData } from '../../db/backupRepo';
import { createDb, type Session, type SetEntry, type TrainingDb } from '../../db/schema';
import { buildBackup } from '../../domain/backup/serialize';
import { discardSession } from './discardSession';
import { importBackup } from './importBackup';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`discard-${crypto.randomUUID()}`);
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
    durationSeconds: null,
  };
}

function set(id: string, sessionId: string, index: number): SetEntry {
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
    loggedAt: 2_000 + index,
  };
}

async function seed(database: TrainingDb, id: string, status: Session['status'], sets: number) {
  await database.sessions.put(session(id, status));
  await database.sessionExercises.bulkPut([
    {
      id: `${id}-se0`,
      sessionId: id,
      exerciseId: 'ex1',
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    },
    {
      id: `${id}-se1`,
      sessionId: id,
      exerciseId: 'ex2',
      order: 1,
      slotId: null,
      swappedFromExerciseId: null,
    },
  ]);
  await database.sets.bulkPut(Array.from({ length: sets }, (_, i) => set(`${id}-set${i}`, id, i)));
}

describe('discardSession', () => {
  it('deletes the sets, the cards and the session and returns the set count', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', 3);

    const outcome = await discardSession(database, 's1');

    expect(outcome).toEqual({ kind: 'discarded', sets: 3 });
    expect(await database.sessions.count()).toBe(0);
    expect(await database.sessionExercises.count()).toBe(0);
    expect(await database.sets.count()).toBe(0);
  });

  it('discards a session with no sets and reports zero', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', 0);

    expect(await discardSession(database, 's1')).toEqual({ kind: 'discarded', sets: 0 });
    expect(await database.sessions.count()).toBe(0);
    expect(await database.sessionExercises.count()).toBe(0);
  });

  it('leaves other sessions untouched', async () => {
    const database = await freshDb();
    await seed(database, 'old', 'finished', 2);
    await seed(database, 's1', 'active', 1);

    await discardSession(database, 's1');

    expect(await database.sessions.get('old')).toBeTruthy();
    expect(await database.sessionExercises.where('sessionId').equals('old').count()).toBe(2);
    expect(await database.sets.where('sessionId').equals('old').count()).toBe(2);
  });

  it('returns not_active for a finished session and changes nothing', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'finished', 2);

    expect(await discardSession(database, 's1')).toEqual({ kind: 'not_active' });
    expect(await database.sessions.count()).toBe(1);
    expect(await database.sets.count()).toBe(2);
  });

  it('returns not_active for a session that does not exist', async () => {
    const database = await freshDb();

    expect(await discardSession(database, 'missing')).toEqual({ kind: 'not_active' });
  });

  it('lets importBackup run again: active_session no longer blocks the import', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', 1);
    const backup = buildBackup(await readAllData(database), {
      exportedAt: 5_000,
      appVersion: '0.0.0',
      timezone: 'UTC',
    });
    const writeSnapshot = vi.fn(async () => {});

    const blocked = await importBackup(database, backup, { writeSnapshot });
    expect(blocked).toEqual({ ok: false, reason: 'active_session' });

    await discardSession(database, 's1');
    const allowed = await importBackup(database, backup, { writeSnapshot });
    expect(allowed.ok).toBe(true);
  });
});

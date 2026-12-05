import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAllData } from '../../db/backupRepo';
import { createDb, type SetEntry, type TrainingDb } from '../../db/schema';
import { parseRestTimerRow, type RestTimerRow } from '../../domain/session/restTimer';
import { createRestService } from './restService';

const LOGGED_AT = 5_000_000;
const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`rest-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}

function setAt(loggedAt: number, id = 'set1'): SetEntry {
  return {
    id,
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: 'ex',
    index: 0,
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

async function storedRow(database: TrainingDb): Promise<RestTimerRow | null> {
  return parseRestTimerRow((await database.meta.get('restTimer'))?.value);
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

describe('restService.start', () => {
  it('writes endsAt = loggedAt + the default 120 s when no setting is stored', async () => {
    const database = freshDb();
    await createRestService({ database }).start(setAt(LOGGED_AT));
    expect(await storedRow(database)).toEqual({
      sessionId: 'live',
      setId: 'set1',
      startedAt: LOGGED_AT,
      endsAt: LOGGED_AT + 120_000,
    });
  });

  it('writes endsAt = loggedAt + 90 000 with restSeconds 90', async () => {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: 90 });
    await createRestService({ database }).start(setAt(LOGGED_AT));
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 90_000);
  });

  it('replaces an earlier running or ended row with the latest set', async () => {
    const database = freshDb();
    const service = createRestService({ database });
    await service.start(setAt(LOGGED_AT, 'first'));
    await service.start(setAt(LOGGED_AT + 600_000, 'second'));
    expect(await storedRow(database)).toMatchObject({
      setId: 'second',
      startedAt: LOGGED_AT + 600_000,
      endsAt: LOGGED_AT + 600_000 + 120_000,
    });
    expect(await database.meta.where('key').equals('restTimer').count()).toBe(1);
  });

  it('is never part of the exported data (meta is device-local)', async () => {
    const database = freshDb();
    await createRestService({ database }).start(setAt(LOGGED_AT));
    expect(JSON.stringify(await readAllData(database))).not.toContain('restTimer');
  });
});

describe('restService.adjust', () => {
  async function started(now: number, restSeconds = 90) {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: restSeconds });
    const service = createRestService({ database, now: () => now });
    await service.start(setAt(LOGGED_AT));
    return { database, service };
  }

  it('moves the end 30 s back', async () => {
    const { database, service } = await started(LOGGED_AT);
    await service.adjust(-30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 60_000);
  });

  it('writes endsAt = now when 30 s back passes now (silent end)', async () => {
    const now = LOGGED_AT + 80_000;
    const { database, service } = await started(now);
    await service.adjust(-30_000);
    expect((await storedRow(database))?.endsAt).toBe(now);
  });

  it('moves the end 30 s forward', async () => {
    const { database, service } = await started(LOGGED_AT);
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 120_000);
  });

  it('caps the remaining time at ten minutes', async () => {
    const { database, service } = await started(LOGGED_AT, 300);
    await database.meta.put({
      key: 'restTimer',
      value: {
        sessionId: 'live',
        setId: 'set1',
        startedAt: LOGGED_AT,
        endsAt: LOGGED_AT + 590_000,
      },
    });
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 600_000);
  });

  it('ignores an ended rest', async () => {
    const now = LOGGED_AT + 200_000;
    const { database, service } = await started(now);
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 90_000);
  });

  it('does nothing without a row', async () => {
    const database = freshDb();
    await createRestService({ database, now: () => LOGGED_AT }).adjust(30_000);
    expect(await storedRow(database)).toBeNull();
  });

  it('ignores a junk row', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'restTimer', value: 'junk' });
    await createRestService({ database, now: () => LOGGED_AT }).adjust(-30_000);
    expect((await database.meta.get('restTimer'))?.value).toBe('junk');
  });
});

describe('restService.skip, hide and clear', () => {
  for (const method of ['skip', 'hide', 'clear'] as const) {
    it(`${method} deletes the row`, async () => {
      const database = freshDb();
      const service = createRestService({ database });
      await service.start(setAt(LOGGED_AT));
      await service[method]();
      expect(await database.meta.get('restTimer')).toBeUndefined();
    });
  }
});

describe('restService with a failing database', () => {
  it('resolves every method when the database rejects', async () => {
    const database = freshDb();
    const service = createRestService({ database, now: () => LOGGED_AT });
    database.close();
    await expect(service.start(setAt(LOGGED_AT))).resolves.toBeUndefined();
    await expect(service.adjust(30_000)).resolves.toBeUndefined();
    await expect(service.skip()).resolves.toBeUndefined();
    await expect(service.hide()).resolves.toBeUndefined();
    await expect(service.clear()).resolves.toBeUndefined();
  });
});

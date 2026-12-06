import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { bootDatabase, ensureFirstLaunch } from './boot';
import { createDb, DATA_TABLE_NAMES, DB_NAME, type TrainingDb } from './schema';

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  return database;
}

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

describe('database identity', () => {
  it("is named 'training' (changing it orphans on-device data, D-13)", () => {
    expect(DB_NAME).toBe('training');
  });
});

describe('schema v3', () => {
  it('opens at version 3 with exactly the seven tables', async () => {
    const database = freshDb();
    await database.open();
    expect(database.verno).toBe(3);
    expect(database.tables.map((table) => table.name).sort()).toEqual(
      [...DATA_TABLE_NAMES, 'meta'].sort(),
    );
  });

  it('lists the six data tables in export order', () => {
    expect([...DATA_TABLE_NAMES]).toEqual([
      'exercises',
      'templates',
      'sessions',
      'sessionExercises',
      'sets',
      'settings',
    ]);
  });

  it('indexes sessions by [labelKey+startedAt] and sets by [exerciseId+loggedAt]', async () => {
    const database = freshDb();
    await database.open();
    const sessionIndexes = database.table('sessions').schema.idxByName;
    const setIndexes = database.table('sets').schema.idxByName;
    expect(sessionIndexes['[labelKey+startedAt]']).toBeDefined();
    expect(setIndexes['[exerciseId+loggedAt]']).toBeDefined();
  });

  it('does not index archivedAt (IndexedDB cannot index null)', async () => {
    const database = freshDb();
    await database.open();
    expect(database.table('exercises').schema.idxByName.archivedAt).toBeUndefined();
  });
});

describe('schema v2 and v3 upgrade', () => {
  it('backfills durationSeconds, moves the newest bodyweight into the setting and leaves every other row and index alone', async () => {
    const name = `t-${Math.random().toString(36).slice(2)}`;
    // A literal copy of the shipped version(1) stores: it mirrors the block in createDb.
    const legacy = new Dexie(name);
    legacy.version(1).stores({
      exercises: 'id, nameKey, primaryMuscle, source',
      templates: 'id, updatedAt',
      sessions: 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId',
      sessionExercises: 'id, sessionId, exerciseId',
      sets: 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]',
      bodyweights: 'id, measuredAt',
      settings: 'key',
      meta: 'key',
    });
    const base = {
      label: 'Push',
      labelKey: 'push',
      localDate: '2026-12-01',
      timezone: 'UTC',
      sourceTemplateId: null,
      baseSlots: null,
      baseTemplateUpdatedAt: null,
    };
    const finished = {
      ...base,
      id: 's-finished',
      status: 'finished',
      startedAt: 1_000_000,
      endedAt: 4_723_400,
    };
    const active = {
      ...base,
      id: 's-active',
      status: 'active',
      startedAt: 9_000_000,
      endedAt: null,
    };
    const backwards = {
      ...base,
      id: 's-backwards',
      status: 'finished',
      startedAt: 5_000_000,
      endedAt: 4_000_000,
    };
    const exercise = { id: 'e1', name: 'Press', nameKey: 'press', primaryMuscle: 'chest' };
    const sessionExercise = { id: 'se1', sessionId: 's-finished', exerciseId: 'e1', order: 0 };
    const set = {
      id: 'set1',
      sessionId: 's-finished',
      sessionExerciseId: 'se1',
      exerciseId: 'e1',
      loggedAt: 2_000_000,
    };
    await legacy.table('sessions').bulkPut([finished, active, backwards]);
    await legacy.table('exercises').put(exercise);
    await legacy.table('sessionExercises').put(sessionExercise);
    await legacy.table('sets').put(set);
    await legacy.table('meta').put({ key: 'firstLaunchAt', value: 1 });
    await legacy.table('bodyweights').bulkPut([
      { id: 'bw-new', measuredAt: 200, weightCentikg: 8240 },
      { id: 'bw-old', measuredAt: 100, weightCentikg: 8000 },
    ]);
    legacy.close();

    const database = createDb(name);
    opened.push(database);
    await database.open();

    expect(database.verno).toBe(3);
    expect(await database.settings.get('bodyweightCentikg')).toEqual({
      key: 'bodyweightCentikg',
      value: 8240,
    });
    expect(database.tables.map((table) => table.name)).not.toContain('bodyweights');
    database.close();
    const raw = await new Promise<string[]>((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const names = [...request.result.objectStoreNames];
        request.result.close();
        resolve(names);
      };
    });
    expect(raw).not.toContain('bodyweights');
    await database.open();
    expect(database.tables.map((table) => table.name).sort()).toEqual(
      [...DATA_TABLE_NAMES, 'meta'].sort(),
    );
    expect(database.table('sessions').schema.idxByName['[labelKey+startedAt]']).toBeDefined();
    expect(database.table('sets').schema.idxByName['[exerciseId+loggedAt]']).toBeDefined();
    expect(await database.table('sessions').get('s-finished')).toEqual({
      ...finished,
      durationSeconds: 3723,
    });
    expect(await database.table('sessions').get('s-active')).toEqual({
      ...active,
      durationSeconds: null,
    });
    expect(await database.table('sessions').get('s-backwards')).toEqual({
      ...backwards,
      durationSeconds: 0,
    });
    expect(await database.table('exercises').get('e1')).toEqual(exercise);
    expect(await database.table('sessionExercises').get('se1')).toEqual(sessionExercise);
    expect(await database.table('sets').get('set1')).toEqual(set);
    expect(await database.table('meta').get('firstLaunchAt')).toEqual({
      key: 'firstLaunchAt',
      value: 1,
    });
  });
});

describe('write durability', () => {
  it("opens with chromeTransactionDurability 'strict' so a logged set survives a kill (SESS-10)", () => {
    const database = freshDb();
    expect(database._options.chromeTransactionDurability).toBe('strict');
  });

  it('keeps schema version 3 (durability is not a schema change)', async () => {
    const database = freshDb();
    await database.open();
    expect(database.verno).toBe(3);
  });
});

describe('boot', () => {
  it('keeps the first meta.firstLaunchAt across a second boot', async () => {
    const database = freshDb();
    await bootDatabase(database, () => 1000);
    await bootDatabase(database, () => 2000);
    expect((await database.meta.get('firstLaunchAt'))?.value).toBe(1000);
  });

  it('ensureFirstLaunch returns the stored value, not the new one', async () => {
    const database = freshDb();
    await database.open();
    expect(await ensureFirstLaunch(database, 1000)).toBe(1000);
    expect(await ensureFirstLaunch(database, 2000)).toBe(1000);
  });
});

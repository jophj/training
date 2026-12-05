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

describe('schema v1', () => {
  it('opens at version 1 with exactly the eight tables', async () => {
    const database = freshDb();
    await database.open();
    expect(database.verno).toBe(1);
    expect(database.tables.map((table) => table.name).sort()).toEqual(
      [...DATA_TABLE_NAMES, 'meta'].sort(),
    );
  });

  it('lists the seven data tables in export order', () => {
    expect([...DATA_TABLE_NAMES]).toEqual([
      'exercises',
      'templates',
      'sessions',
      'sessionExercises',
      'sets',
      'bodyweights',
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

describe('write durability', () => {
  it("opens with chromeTransactionDurability 'strict' so a logged set survives a kill (SESS-10)", () => {
    const database = freshDb();
    expect(database._options.chromeTransactionDurability).toBe('strict');
  });

  it('keeps schema version 1 (durability is not a schema change)', async () => {
    const database = freshDb();
    await database.open();
    expect(database.verno).toBe(1);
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

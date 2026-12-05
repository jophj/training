import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Exercise, type TrainingDb } from '../../db/schema';
import {
  BUNDLED_DATASET_VERSION,
  BUNDLED_EXERCISES,
} from '../../domain/exercises/bundled.generated';
import { normalizeKey } from '../../domain/keys';
import { bundledExerciseId, seedBundledExercises } from './seedExercises';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function custom(id: string, name: string): Exercise {
  return {
    id,
    name,
    nameKey: normalizeKey(name),
    equipment: null,
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

const BENCH = bundledExerciseId('Barbell_Bench_Press_-_Medium_Grip');

describe('bundledExerciseId', () => {
  it("prefixes the upstream id with 'bundled:'", () => {
    expect(bundledExerciseId('Pullups')).toBe('bundled:Pullups');
  });
});

describe('seedBundledExercises', () => {
  it('adds all 739 rows with catalogue fields and sets the marker on the first run', async () => {
    const database = await freshDb();

    const outcome = await seedBundledExercises(database);

    expect(outcome).toEqual({ kind: 'seeded', added: 739, updated: 0 });
    expect(await database.exercises.count()).toBe(739);
    expect(await database.exercises.where('source').equals('bundled').count()).toBe(739);
    expect((await database.meta.get('bundledDatasetVersion'))?.value).toBe(BUNDLED_DATASET_VERSION);

    const bench = await database.exercises.get(BENCH);
    expect(bench?.name).toBe('Barbell Bench Press');
    expect(bench?.nameKey).toBe('barbell bench press');
    expect(bench?.sourceId).toBe('Barbell_Bench_Press_-_Medium_Grip');
    expect(bench?.source).toBe('bundled');
    expect(bench?.datasetVersion).toBe(BUNDLED_DATASET_VERSION);
    expect(bench?.archivedAt).toBeNull();
  });

  it("derives loadType from equipment: 'body only' is bodyweight, everything else external", async () => {
    const database = await freshDb();
    await seedBundledExercises(database);

    const rows = await database.exercises.toArray();
    const wrong = rows.filter((row) => {
      const expected = row.equipment === 'body only' ? 'bodyweight' : 'external';
      return row.loadType !== expected;
    });
    expect(wrong.map((row) => row.id)).toEqual([]);
    expect((await database.exercises.get(bundledExerciseId('Pullups')))?.loadType).toBe(
      'bodyweight',
    );
    expect((await database.exercises.get(BENCH))?.loadType).toBe('external');
  });

  it('is skipped on the second run', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);

    expect(await seedBundledExercises(database)).toEqual({ kind: 'skipped' });
    expect(await database.exercises.count()).toBe(739);
  });

  it('leaves a custom row with a colliding nameKey untouched', async () => {
    const database = await freshDb();
    const mine = custom('01CUSTOM', 'Barbell Bench Press');
    await database.exercises.put(mine);

    await seedBundledExercises(database);

    expect(await database.exercises.get('01CUSTOM')).toEqual(mine);
    expect(await database.exercises.count()).toBe(740);
    expect((await database.exercises.get(BENCH))?.source).toBe('bundled');
  });

  it('reseeds when the marker is set but bundled rows are gone (an import replaced the table)', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    await database.exercises.where('source').equals('bundled').delete();
    expect(await database.exercises.count()).toBe(0);

    const outcome = await seedBundledExercises(database);

    expect(outcome).toEqual({ kind: 'seeded', added: 739, updated: 0 });
    expect(await database.exercises.count()).toBe(739);
  });

  it('adds only the missing rows when some are gone', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    await database.exercises.bulkDelete([BENCH, bundledExerciseId('Pullups')]);

    const outcome = await seedBundledExercises(database);

    expect(outcome).toEqual({ kind: 'seeded', added: 2, updated: 0 });
    expect(await database.exercises.count()).toBe(739);
  });

  it('updates only catalogue fields of an older bundled row and keeps loadType and archivedAt', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    const stale = await database.exercises.get(BENCH);
    if (!stale) throw new Error('bench missing');
    await database.exercises.put({
      ...stale,
      name: 'Old Bench Name',
      nameKey: 'old bench name',
      primaryMuscle: 'neck',
      datasetVersion: 0,
      loadType: 'assisted',
      archivedAt: 1234,
    });
    await database.meta.put({ key: 'bundledDatasetVersion', value: 0 });

    const outcome = await seedBundledExercises(database);

    expect(outcome).toEqual({ kind: 'seeded', added: 0, updated: 1 });
    const row = await database.exercises.get(BENCH);
    expect(row?.name).toBe('Barbell Bench Press');
    expect(row?.nameKey).toBe('barbell bench press');
    expect(row?.primaryMuscle).toBe('chest');
    expect(row?.datasetVersion).toBe(BUNDLED_DATASET_VERSION);
    expect(row?.loadType).toBe('assisted');
    expect(row?.archivedAt).toBe(1234);
    expect((await database.meta.get('bundledDatasetVersion'))?.value).toBe(BUNDLED_DATASET_VERSION);
  });

  it('re-seeds once an install that holds the old hand-numbered marker, leaving custom rows alone', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    const stale = await database.exercises.get(BENCH);
    if (!stale) throw new Error('bench missing');
    await database.exercises.put({
      ...stale,
      name: 'Stale Bench Name',
      nameKey: 'stale bench name',
      datasetVersion: 1,
    });
    const mine = custom('custom:mine', 'My Own Move');
    await database.exercises.put(mine);
    await database.meta.put({ key: 'bundledDatasetVersion', value: 1 });

    expect(await seedBundledExercises(database)).toEqual({ kind: 'seeded', added: 0, updated: 1 });
    expect((await database.exercises.get(BENCH))?.name).toBe('Barbell Bench Press');
    expect(await database.exercises.get('custom:mine')).toEqual(mine);
    expect((await database.meta.get('bundledDatasetVersion'))?.value).toBe(BUNDLED_DATASET_VERSION);

    expect(await seedBundledExercises(database)).toEqual({ kind: 'skipped' });
  });

  it('never deletes a bundled row that is no longer in the catalogue', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    const retired: Exercise = {
      ...custom('bundled:Retired_Move', 'Retired Move'),
      source: 'bundled',
      sourceId: 'Retired_Move',
      datasetVersion: 0,
    };
    await database.exercises.put(retired);
    await database.meta.put({ key: 'bundledDatasetVersion', value: 0 });

    await seedBundledExercises(database);

    expect(await database.exercises.get('bundled:Retired_Move')).toEqual(retired);
    expect(BUNDLED_EXERCISES).toHaveLength(739);
  });

  it('returns failed instead of throwing when the database is closed', async () => {
    const database = await freshDb();
    database.close();

    expect(await seedBundledExercises(database)).toEqual({ kind: 'failed' });
  });
});

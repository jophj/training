import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Exercise, type TrainingDb } from '../../db/schema';
import { setLoadType } from './setLoadType';

const opened: TrainingDb[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

const PULL_UP: Exercise = {
  id: 'test:pull-up',
  name: 'Pull-up',
  nameKey: 'pull-up',
  equipment: 'body only',
  primaryMuscle: 'lats',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

describe('setLoadType (EXER-04)', () => {
  it('updates the exercise row in both directions and touches nothing else', async () => {
    const database = await freshDb();
    await database.exercises.put(PULL_UP);

    expect(await setLoadType(database, PULL_UP.id, 'bodyweight')).toBe('updated');
    expect(await database.exercises.get(PULL_UP.id)).toEqual({
      ...PULL_UP,
      loadType: 'bodyweight',
    });

    expect(await setLoadType(database, PULL_UP.id, 'external')).toBe('updated');
    expect(await database.exercises.get(PULL_UP.id)).toEqual(PULL_UP);
  });

  it('returns not_found and writes nothing for an unknown exercise', async () => {
    const database = await freshDb();

    expect(await setLoadType(database, 'test:missing', 'bodyweight')).toBe('not_found');

    expect(await database.exercises.count()).toBe(0);
  });

  it('returns failed, logging only the error name, when the database cannot be written', async () => {
    const database = await freshDb();
    await database.exercises.put(PULL_UP);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    database.close();

    expect(await setLoadType(database, PULL_UP.id, 'bodyweight')).toBe('failed');

    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Pull-up');
  });
});

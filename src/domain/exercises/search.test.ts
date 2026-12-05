import { afterEach, describe, expect, it } from 'vitest';
import { seedBundledExercises } from '../../app/commands/seedExercises';
import { loadSearchDocs } from '../../db/exerciseRepo';
import { createDb, type TrainingDb } from '../../db/schema';
import { createExerciseIndex, searchExercises } from './search';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function seededIndex() {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await seedBundledExercises(database);
  return createExerciseIndex(await loadSearchDocs(database));
}

describe('exercise search over a seeded database', () => {
  it("puts Barbell Bench Press in the top 3 for 'bench'", async () => {
    const index = await seededIndex();

    const ids = searchExercises(index, 'bench');

    expect(ids.slice(0, 3)).toContain('bundled:Barbell_Bench_Press_-_Medium_Grip');
  });

  it('returns no ids for an empty query', async () => {
    const index = await seededIndex();

    expect(searchExercises(index, '   ')).toEqual([]);
  });
});

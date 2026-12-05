import type { TrainingDb } from '../../db/schema';

export type SetLoadTypeOutcome = 'updated' | 'not_found' | 'failed';

/**
 * Marks an exercise as counted with external load or as bodyweight (EXER-04). The load type stays a
 * property of the exercise: no set records a copy, so every figure of every past and future set of
 * the exercise follows at read time. 'assisted' is never written from here. One read-write
 * transaction on the exercises table reads the row and updates it; a missing row writes nothing.
 */
export async function setLoadType(
  database: TrainingDb,
  exerciseId: string,
  loadType: 'external' | 'bodyweight',
): Promise<SetLoadTypeOutcome> {
  try {
    return await database.transaction('rw', database.exercises, async () => {
      const row = await database.exercises.get(exerciseId);
      if (row === undefined) return 'not_found';
      await database.exercises.update(exerciseId, { loadType });
      return 'updated';
    });
  } catch (error) {
    // Only the error name is logged: never an exercise name.
    console.warn('Load type could not be changed:', error instanceof Error ? error.name : 'Error');
    return 'failed';
  }
}

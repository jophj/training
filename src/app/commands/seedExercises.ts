import type { Exercise, TrainingDb } from '../../db/schema';
import {
  BUNDLED_DATASET_VERSION,
  BUNDLED_EXERCISES,
} from '../../domain/exercises/bundled.generated';
import type { BundledExercise } from '../../domain/exercises/types';
import { normalizeKey } from '../../domain/keys';

export type SeedOutcome =
  | { kind: 'seeded'; added: number; updated: number }
  | { kind: 'skipped' }
  | { kind: 'failed' };

/** The exercise id of a bundled catalogue row: 'bundled:' plus the upstream id. */
export function bundledExerciseId(upstreamId: string): string {
  return `bundled:${upstreamId}`;
}

function toRow(entry: BundledExercise): Exercise {
  return {
    id: bundledExerciseId(entry.id),
    name: entry.name,
    nameKey: normalizeKey(entry.name),
    equipment: entry.equipment,
    primaryMuscle: entry.primaryMuscle,
    loadType: entry.equipment === 'body only' ? 'bodyweight' : 'external',
    source: 'bundled',
    sourceId: entry.id,
    datasetVersion: BUNDLED_DATASET_VERSION,
    archivedAt: null,
  };
}

/**
 * Puts the bundled catalogue into the exercises table. Idempotent and cheap on a normal boot: it
 * is skipped when the device marker equals the dataset version AND the bundled row count equals the
 * catalogue length (the marker alone is not enough, because an import can replace the exercises
 * table while the device-local marker stays).
 *
 * Otherwise one read-write transaction adds the missing 'bundled:' rows and refreshes only the
 * catalogue fields (name, nameKey, equipment, primaryMuscle, datasetVersion) of existing ones. It
 * never deletes, never touches custom rows, and keeps loadType and archivedAt of existing rows.
 * It never throws; a failure is logged by error name only and retried on the next boot.
 */
export async function seedBundledExercises(database: TrainingDb): Promise<SeedOutcome> {
  try {
    const marker = await database.meta.get('bundledDatasetVersion');
    if (marker?.value === BUNDLED_DATASET_VERSION) {
      const bundledCount = await database.exercises.where('source').equals('bundled').count();
      if (bundledCount === BUNDLED_EXERCISES.length) {
        return { kind: 'skipped' };
      }
    }

    return await database.transaction(
      'rw',
      [database.exercises, database.meta],
      async (): Promise<SeedOutcome> => {
        const ids = BUNDLED_EXERCISES.map((entry) => bundledExerciseId(entry.id));
        const existing = await database.exercises.bulkGet(ids);
        const toAdd: Exercise[] = [];
        const toUpdate: Exercise[] = [];
        BUNDLED_EXERCISES.forEach((entry, position) => {
          const fresh = toRow(entry);
          const current = existing[position];
          if (!current) {
            toAdd.push(fresh);
            return;
          }
          const changed =
            current.name !== fresh.name ||
            current.nameKey !== fresh.nameKey ||
            current.equipment !== fresh.equipment ||
            current.primaryMuscle !== fresh.primaryMuscle ||
            current.datasetVersion !== fresh.datasetVersion;
          if (changed) {
            toUpdate.push({
              ...current,
              name: fresh.name,
              nameKey: fresh.nameKey,
              equipment: fresh.equipment,
              primaryMuscle: fresh.primaryMuscle,
              datasetVersion: fresh.datasetVersion,
            });
          }
        });
        if (toAdd.length > 0) {
          await database.exercises.bulkAdd(toAdd);
        }
        if (toUpdate.length > 0) {
          await database.exercises.bulkPut(toUpdate);
        }
        await database.meta.put({ key: 'bundledDatasetVersion', value: BUNDLED_DATASET_VERSION });
        return { kind: 'seeded', added: toAdd.length, updated: toUpdate.length };
      },
    );
  } catch (error) {
    // Only the error name is logged: never an exercise name.
    console.warn(
      'Exercise catalogue could not be seeded:',
      error instanceof Error ? error.name : 'Error',
    );
    return { kind: 'failed' };
  }
}

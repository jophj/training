import { loadSearchDocs } from '../../db/exerciseRepo';
import type { Template, TrainingDb } from '../../db/schema';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../../domain/exercises/types';
import { normalizeKey } from '../../domain/keys';
import {
  toWorkoutFileJson,
  type WorkoutFile,
  type WorkoutFileExercise,
  type WorkoutFileWorkout,
  workoutFileName,
} from '../../domain/workoutFile/format';
import { createExercise } from './createExercise';
import { createTemplate } from './templates';

const MUSCLES: readonly string[] = MUSCLE_VALUES;
const EQUIPMENT: readonly string[] = EQUIPMENT_VALUES;

export interface ExportedWorkouts {
  fileName: string;
  json: string;
  count: number;
}

function byCreation(a: Template, b: Template): number {
  return a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Builds the workouts file text. With `templateIds` null every saved workout is exported in list
 * order (createdAt, then id); otherwise the given ids in the given order, missing ones skipped. A
 * slot whose exercise row is gone, or whose muscle is outside the vocabulary, is skipped so that an
 * exported file always re-imports; a workout left with no exercises is skipped. One read transaction.
 */
export async function exportWorkouts(
  database: TrainingDb,
  templateIds: readonly string[] | null = null,
  now: () => number = Date.now,
): Promise<ExportedWorkouts> {
  const workouts = await database.transaction(
    'r',
    [database.templates, database.exercises],
    async (): Promise<WorkoutFileWorkout[]> => {
      let templates: Template[];
      if (templateIds === null) {
        templates = (await database.templates.toArray()).sort(byCreation);
      } else {
        const rows = await database.templates.bulkGet([...templateIds]);
        templates = rows.filter((row): row is Template => row !== undefined);
      }

      const result: WorkoutFileWorkout[] = [];
      for (const template of templates) {
        const rows = await database.exercises.bulkGet(
          template.slots.map((slot) => slot.exerciseId),
        );
        const exercises: WorkoutFileExercise[] = [];
        for (const row of rows) {
          if (row === undefined || !MUSCLES.includes(row.primaryMuscle)) continue;
          const entry: WorkoutFileExercise = {
            name: row.name,
            muscle: row.primaryMuscle as WorkoutFileExercise['muscle'],
          };
          if (row.equipment !== null && EQUIPMENT.includes(row.equipment)) {
            entry.equipment = row.equipment as NonNullable<WorkoutFileExercise['equipment']>;
          }
          exercises.push(entry);
        }
        if (exercises.length === 0) continue;
        result.push({ name: template.name, label: template.label, exercises });
      }
      return result;
    },
  );

  return {
    fileName: workoutFileName(new Date(now())),
    json: toWorkoutFileJson({ format: 'training-workouts', version: 1, workouts }),
    count: workouts.length,
  };
}

export type ImportWorkoutsOutcome =
  | { kind: 'imported'; workouts: number; newExercises: string[] }
  | { kind: 'failed' };

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'Error';
}

/**
 * Adds one saved workout per file entry, in file order. Additive: it never updates or deletes a row.
 *
 * Exercises are matched deterministically: the exact normalized name of a non-archived exercise,
 * then an exact bundled alias (a shared alias goes to the higher boost, then the earlier row), then
 * an exercise this import created already. Anything else becomes a new custom exercise. Fuzzy search
 * hits are never accepted, because a silent wrong match would merge the history of two lifts.
 *
 * All work runs in ONE read-write transaction. Dexie runs the nested createExercise and
 * createTemplate transactions as sub-transactions because their tables sit inside the outer scope.
 * Their own catch turns a failure into an outcome, which this command rethrows so the outer
 * transaction rolls back. The monotonic newId keeps file order in the saved list.
 */
export async function importWorkouts(
  database: TrainingDb,
  file: WorkoutFile,
  now: () => number = Date.now,
): Promise<ImportWorkoutsOutcome> {
  try {
    return await database.transaction(
      'rw',
      [database.exercises, database.templates],
      async (): Promise<ImportWorkoutsOutcome> => {
        const docs = await loadSearchDocs(database);
        const byName = new Map<string, string>();
        const byAlias = new Map<string, { id: string; boost: number }>();
        for (const doc of docs) {
          if (!byName.has(doc.nameKey)) byName.set(doc.nameKey, doc.id);
          for (const alias of doc.aliases) {
            const key = normalizeKey(alias);
            const held = byAlias.get(key);
            if (held === undefined || doc.boost > held.boost) {
              byAlias.set(key, { id: doc.id, boost: doc.boost });
            }
          }
        }
        const createdHere = new Map<string, string>();
        const newExercises: string[] = [];

        async function resolve(entry: WorkoutFileExercise): Promise<string> {
          const key = normalizeKey(entry.name);
          const known = byName.get(key) ?? byAlias.get(key)?.id ?? createdHere.get(key);
          if (known !== undefined) return known;

          const outcome = await createExercise(database, {
            name: entry.name,
            equipment: entry.equipment ?? 'other',
            primaryMuscle: entry.muscle,
            loadType: entry.equipment === 'body only' ? 'bodyweight' : 'external',
          });
          if (outcome.kind === 'duplicate') {
            createdHere.set(key, outcome.existingId);
            return outcome.existingId;
          }
          if (outcome.kind !== 'created') throw new Error('ExerciseNotCreated');
          const row = await database.exercises.get(outcome.exerciseId);
          newExercises.push(row?.name ?? entry.name);
          createdHere.set(key, outcome.exerciseId);
          return outcome.exerciseId;
        }

        for (const workout of file.workouts) {
          const exerciseIds: string[] = [];
          for (const entry of workout.exercises) {
            const id = await resolve(entry);
            if (!exerciseIds.includes(id)) exerciseIds.push(id);
          }
          const outcome = await createTemplate(
            database,
            {
              name: workout.name,
              label:
                workout.label !== undefined && workout.label !== '' ? workout.label : workout.name,
              exerciseIds,
            },
            now,
          );
          if (outcome.kind !== 'created') throw new Error('WorkoutNotCreated');
        }
        return { kind: 'imported', workouts: file.workouts.length, newExercises };
      },
    );
  } catch (error) {
    // Only the error name is logged: never a name from the file.
    console.warn('Workouts could not be imported:', errorName(error));
    return { kind: 'failed' };
  }
}

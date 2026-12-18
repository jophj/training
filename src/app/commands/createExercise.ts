import type { Exercise, TrainingDb } from '../../db/schema';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../../domain/exercises/types';
import { newId } from '../../domain/ids';
import { EXERCISE_NAME_MAX, normalizeKey } from '../../domain/keys';

export type CreateExerciseOutcome =
  | { kind: 'created'; exerciseId: string }
  | { kind: 'duplicate'; existingId: string }
  | { kind: 'invalid' }
  | { kind: 'failed' };

export interface CreateExerciseInput {
  name: string;
  equipment: string;
  primaryMuscle: string;
  loadType: 'external' | 'bodyweight';
}

const LOAD_TYPES: readonly string[] = ['external', 'bodyweight'];

/** The stored name: NFKC, trimmed, whitespace collapsed, cut at 60 code points (never inside a pair). */
function cleanName(text: string): string {
  const tidy = text.normalize('NFKC').trim().replace(/\s+/g, ' ');
  return Array.from(tidy).slice(0, EXERCISE_NAME_MAX).join('').trimEnd();
}

type ExerciseFields = Pick<Exercise, 'name' | 'equipment' | 'primaryMuscle' | 'loadType'>;

type SaveError = Exclude<CreateExerciseOutcome, { kind: 'created' }>;

export type UpdateExerciseOutcome = { kind: 'updated'; name: string } | SaveError;

function isValid(input: ExerciseFields, previous?: Exercise): boolean {
  return (
    input.name !== '' &&
    (input.equipment === previous?.equipment ||
      (input.equipment !== null &&
        (EQUIPMENT_VALUES as readonly string[]).includes(input.equipment))) &&
    (input.primaryMuscle === previous?.primaryMuscle ||
      (MUSCLE_VALUES as readonly string[]).includes(input.primaryMuscle)) &&
    (input.loadType === previous?.loadType || LOAD_TYPES.includes(input.loadType))
  );
}

function findDuplicate(database: TrainingDb, nameKey: string) {
  return database.exercises
    .where('nameKey')
    .equals(nameKey)
    .filter((row) => row.archivedAt === null)
    .first();
}

/**
 * Writes one custom exercise. The name is cleaned and capped, the vocabulary is checked, then one
 * read-write transaction looks for a non-archived exercise (custom or bundled) with the same
 * normalized name: that id comes back as `duplicate` and nothing is written. Two calls started
 * together cannot both create, because Dexie runs read-write transactions on the table one at a time.
 */
export async function createExercise(
  database: TrainingDb,
  input: CreateExerciseInput,
): Promise<CreateExerciseOutcome> {
  const name = cleanName(input.name);
  if (!isValid({ ...input, name })) {
    return { kind: 'invalid' };
  }
  const nameKey = normalizeKey(name);

  async function write(): Promise<CreateExerciseOutcome> {
    const existing = await findDuplicate(database, nameKey);
    if (existing) {
      return { kind: 'duplicate', existingId: existing.id };
    }
    const row: Exercise = {
      id: newId(),
      name,
      nameKey,
      equipment: input.equipment,
      primaryMuscle: input.primaryMuscle,
      loadType: input.loadType,
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    };
    await database.exercises.add(row);
    return { kind: 'created', exerciseId: row.id };
  }

  try {
    return await database.transaction('rw', database.exercises, write);
  } catch (error) {
    // Only the error name is logged: never an exercise name.
    console.warn('Exercise could not be created:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

/** Updates the catalog row in place, keeping workout and history references by ID intact. */
export async function updateExercise(
  database: TrainingDb,
  exerciseId: string,
  input: ExerciseFields,
): Promise<UpdateExerciseOutcome> {
  try {
    return await database.transaction('rw', database.exercises, async () => {
      const current = await database.exercises.get(exerciseId);
      if (current?.source !== 'custom' || current.archivedAt !== null) return { kind: 'failed' };
      const name = input.name === current.name ? current.name : cleanName(input.name);
      const nameKey = input.name === current.name ? current.nameKey : normalizeKey(name);
      const fields = { ...input, name };
      if (!isValid(fields, current)) return { kind: 'invalid' };
      if (nameKey !== current.nameKey) {
        const existing = await findDuplicate(database, nameKey);
        if (existing) return { kind: 'duplicate', existingId: existing.id };
      }
      await database.exercises.update(exerciseId, {
        name,
        nameKey,
        equipment: fields.equipment,
        primaryMuscle: fields.primaryMuscle,
        loadType: fields.loadType,
      });
      return { kind: 'updated', name };
    });
  } catch (error) {
    console.warn('Exercise could not be updated:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

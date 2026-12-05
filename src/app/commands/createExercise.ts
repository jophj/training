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

function isValid(name: string, input: CreateExerciseInput): boolean {
  return (
    name !== '' &&
    (EQUIPMENT_VALUES as readonly string[]).includes(input.equipment) &&
    (MUSCLE_VALUES as readonly string[]).includes(input.primaryMuscle) &&
    LOAD_TYPES.includes(input.loadType)
  );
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
  if (!isValid(name, input)) {
    return { kind: 'invalid' };
  }
  const nameKey = normalizeKey(name);

  async function write(): Promise<CreateExerciseOutcome> {
    const existing = await database.exercises
      .where('nameKey')
      .equals(nameKey)
      .filter((row) => row.archivedAt === null)
      .first();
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

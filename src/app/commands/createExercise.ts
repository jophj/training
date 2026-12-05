import type { TrainingDb } from '../../db/schema';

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

// RED stub: the real implementation arrives in the GREEN commit.
export async function createExercise(
  _database: TrainingDb,
  _input: CreateExerciseInput,
): Promise<CreateExerciseOutcome> {
  return { kind: 'failed' };
}

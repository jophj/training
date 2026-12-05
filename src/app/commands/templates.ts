import type { TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { cleanLabel, normalizeKey } from '../../domain/keys';

export type CreateTemplateOutcome =
  | { kind: 'created'; templateId: string }
  | { kind: 'invalid_name' }
  | { kind: 'invalid_label' }
  | { kind: 'no_exercises' }
  | { kind: 'duplicate_exercise' }
  | { kind: 'exercise_not_found' }
  | { kind: 'failed' };

export interface CreateTemplateInput {
  name: string;
  label: string;
  exerciseIds: readonly string[];
}

/** The error's name only: never a workout name, a label or an exercise id goes to the console. */
function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'Error';
}

/**
 * Writes one saved workout. The name and the label are cleaned like a session label (NFKC, trimmed,
 * collapsed, cut at 40 code points); an empty name, an empty label, no exercises or a repeated
 * exercise is refused before anything is written (D-05). One read-write transaction checks that
 * every exercise row exists, then writes the row with a fresh ULID for the workout and for each slot.
 */
export async function createTemplate(
  database: TrainingDb,
  input: CreateTemplateInput,
  now: () => number = Date.now,
): Promise<CreateTemplateOutcome> {
  const name = cleanLabel(input.name);
  if (name === '') return { kind: 'invalid_name' };
  const label = cleanLabel(input.label);
  if (label === '') return { kind: 'invalid_label' };
  if (input.exerciseIds.length === 0) return { kind: 'no_exercises' };
  if (new Set(input.exerciseIds).size !== input.exerciseIds.length) {
    return { kind: 'duplicate_exercise' };
  }

  try {
    return await database.transaction(
      'rw',
      [database.templates, database.exercises],
      async (): Promise<CreateTemplateOutcome> => {
        const rows = await database.exercises.bulkGet([...input.exerciseIds]);
        if (rows.some((row) => row === undefined)) return { kind: 'exercise_not_found' };

        const stamp = now();
        const templateId = newId();
        await database.templates.add({
          id: templateId,
          name,
          label,
          labelKey: normalizeKey(label),
          slots: input.exerciseIds.map((exerciseId) => ({ slotId: newId(), exerciseId })),
          createdAt: stamp,
          updatedAt: stamp,
        });
        return { kind: 'created', templateId };
      },
    );
  } catch (error) {
    console.warn('Workout could not be saved:', errorName(error));
    return { kind: 'failed' };
  }
}

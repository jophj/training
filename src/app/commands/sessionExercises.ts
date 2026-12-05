import type { TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';

export type AddOutcome =
  | { kind: 'added'; sessionExerciseId: string }
  | { kind: 'already_in_session'; sessionExerciseId: string }
  | { kind: 'not_active' }
  | { kind: 'not_found' }
  | { kind: 'failed' };

/**
 * Appends an exercise to the end of an active session. One read-write transaction checks the
 * session (`not_active`) and the exercise (`not_found`); an exercise that is already a card of this
 * session is not added twice (`already_in_session` carries that card's id so the UI can open it).
 * The new card's `order` is the highest existing order plus one.
 */
export async function addSessionExercise(
  database: TrainingDb,
  sessionId: string,
  exerciseId: string,
): Promise<AddOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.exercises];
  try {
    return await database.transaction('rw', tables, async (): Promise<AddOutcome> => {
      const session = await database.sessions.get(sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      if (!(await database.exercises.get(exerciseId))) {
        return { kind: 'not_found' };
      }
      const cards = await database.sessionExercises.where('sessionId').equals(sessionId).toArray();
      const existing = cards.find((card) => card.exerciseId === exerciseId);
      if (existing) {
        return { kind: 'already_in_session', sessionExerciseId: existing.id };
      }
      const order = cards.reduce((max, card) => Math.max(max, card.order), -1) + 1;
      const sessionExerciseId = newId();
      await database.sessionExercises.add({
        id: sessionExerciseId,
        sessionId,
        exerciseId,
        order,
        slotId: null,
        swappedFromExerciseId: null,
      });
      return { kind: 'added', sessionExerciseId };
    });
  } catch (error) {
    // Only the error name is logged: never an exercise name or a value.
    console.warn('Exercise could not be added:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

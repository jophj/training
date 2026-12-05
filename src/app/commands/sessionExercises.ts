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

export type SwapOutcome =
  | { kind: 'swapped' }
  | { kind: 'unchanged' }
  | { kind: 'has_sets' }
  | { kind: 'already_in_session'; sessionExerciseId: string }
  | { kind: 'not_active' }
  | { kind: 'not_found' }
  | { kind: 'failed' };

/**
 * Replaces the exercise of a card that has no logged sets, in place (same id and order). The first
 * exercise the card held stays in `swappedFromExerciseId` through further swaps and returns to null
 * when the card is swapped back to it. One read-write transaction checks the card (`not_found`),
 * its session (`not_active`), the sets (`has_sets`: history is never re-attributed), the other cards
 * (`already_in_session` names the card that already holds the target) and the target exercise.
 */
export async function swapSessionExercise(
  database: TrainingDb,
  sessionExerciseId: string,
  exerciseId: string,
): Promise<SwapOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets, database.exercises];
  try {
    return await database.transaction('rw', tables, async (): Promise<SwapOutcome> => {
      const existing = await database.sessionExercises.get(sessionExerciseId);
      if (!existing) {
        return { kind: 'not_found' };
      }
      const session = await database.sessions.get(existing.sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      if (existing.exerciseId === exerciseId) {
        return { kind: 'unchanged' };
      }
      if ((await database.sets.where('sessionExerciseId').equals(existing.id).count()) > 0) {
        return { kind: 'has_sets' };
      }
      const cards = await database.sessionExercises
        .where('sessionId')
        .equals(existing.sessionId)
        .toArray();
      const holder = cards.find((card) => card.exerciseId === exerciseId);
      if (holder) {
        return { kind: 'already_in_session', sessionExerciseId: holder.id };
      }
      if (!(await database.exercises.get(exerciseId))) {
        return { kind: 'not_found' };
      }
      const original = existing.swappedFromExerciseId ?? existing.exerciseId;
      await database.sessionExercises.update(existing.id, {
        exerciseId,
        swappedFromExerciseId: original === exerciseId ? null : original,
      });
      return { kind: 'swapped' };
    });
  } catch (error) {
    // Only the error name is logged: never an exercise name or a value.
    console.warn('Exercise could not be swapped:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

export type RemoveOutcome =
  | { kind: 'removed'; sets: number }
  | { kind: 'not_active' }
  | { kind: 'not_found' }
  | { kind: 'failed' };

/**
 * Removes a card and every set logged on it, then renumbers the remaining cards 0..n-1. One
 * read-write transaction over sets and cards, so a Log racing a removal either lands first (and is
 * deleted with the card) or finds the card gone (`logSet` returns `not_found`): no orphan set.
 * Asking the user first is the caller's concern; the deleted set count is returned.
 */
export async function removeSessionExercise(
  database: TrainingDb,
  sessionExerciseId: string,
): Promise<RemoveOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<RemoveOutcome> => {
      const existing = await database.sessionExercises.get(sessionExerciseId);
      if (!existing) {
        return { kind: 'not_found' };
      }
      const session = await database.sessions.get(existing.sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      const cardSets = database.sets.where('sessionExerciseId').equals(existing.id);
      const sets = await cardSets.count();
      await cardSets.delete();
      await database.sessionExercises.delete(existing.id);

      const rest = await database.sessionExercises
        .where('sessionId')
        .equals(existing.sessionId)
        .sortBy('order');
      for (const [position, card] of rest.entries()) {
        if (card.order !== position) {
          await database.sessionExercises.update(card.id, { order: position });
        }
      }
      return { kind: 'removed', sets };
    });
  } catch (error) {
    // Only the error name is logged: never an exercise name or a value.
    console.warn('Exercise could not be removed:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

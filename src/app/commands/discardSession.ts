import type { TrainingDb } from '../../db/schema';

export type DiscardOutcome =
  | { kind: 'discarded'; sets: number }
  | { kind: 'not_active' }
  | { kind: 'failed' };

/**
 * Deletes an active session with its sets and cards in one read-write transaction, so a failure
 * leaves it whole. Returns how many sets went. A session that is no longer active (finished,
 * discarded, or gone) changes nothing. Other sessions are never touched.
 */
export async function discardSession(
  database: TrainingDb,
  sessionId: string,
): Promise<DiscardOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<DiscardOutcome> => {
      const session = await database.sessions.get(sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      const sets = await database.sets.where('sessionId').equals(sessionId).delete();
      await database.sessionExercises.where('sessionId').equals(sessionId).delete();
      await database.sessions.delete(sessionId);
      return { kind: 'discarded', sets };
    });
  } catch (error) {
    // Only the error name is logged: never a label, an exercise name or a value.
    console.warn('Session could not be discarded:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

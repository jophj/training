import type { TrainingDb } from '../../db/schema';
import { finishEndedAt } from '../../domain/session/lifecycle';

export type FinishOutcome =
  | { kind: 'finished'; endedAt: number }
  | { kind: 'discarded' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

/**
 * Finishes the session in one read-write transaction. The end time is the last logged set, never
 * the moment of the tap. A session with no sets is deleted with its cards instead of being saved.
 * A session that is no longer active (finished, discarded, or gone) changes nothing.
 */
export async function finishSession(
  database: TrainingDb,
  sessionId: string,
): Promise<FinishOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<FinishOutcome> => {
      const session = await database.sessions.get(sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      const sets = await database.sets.where('sessionId').equals(sessionId).toArray();
      const endedAt = finishEndedAt(sets);
      if (endedAt === null) {
        await database.sessionExercises.where('sessionId').equals(sessionId).delete();
        await database.sessions.delete(sessionId);
        return { kind: 'discarded' };
      }
      await database.sessions.update(sessionId, { status: 'finished', endedAt });
      return { kind: 'finished', endedAt };
    });
  } catch (error) {
    // Only the error name is logged: never a label, an exercise name or a value.
    console.warn('Session could not be finished:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

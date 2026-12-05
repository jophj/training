import type { TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { finishEndedAt } from '../../domain/session/lifecycle';
import { sessionDurationSeconds } from '../../domain/session/sessionClock';
import { resolveTemplateChanges } from '../../domain/templates/apply';
import { offeredChanges } from '../../domain/templates/diff';

export type FinishOutcome =
  | { kind: 'finished'; endedAt: number; appliedChanges: number }
  | { kind: 'discarded' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

export type FinishOptions = {
  /** Keys of the Finish-sheet switches that are on; only offered changes among them are applied. */
  acceptedChangeKeys?: readonly string[];
  now?: () => number;
};

/**
 * Finishes the session in one read-write transaction. The end time is the last logged set, never
 * the moment of the tap, and the stored duration runs from the start to that same last set. A
 * session with no sets is deleted with its cards instead of being saved
 * (the accepted keys are ignored then). A session that is no longer active (finished, discarded,
 * or gone) changes nothing.
 *
 * For a session that started from a saved workout, the switched-on changes are applied to the
 * workout in the same transaction. The offered list is recomputed here from the workout as it is
 * now and intersected with the accepted keys, so a stale sheet can never apply a wrong change.
 * `appliedChanges` counts the changes that actually took effect, not the ones switched on. With
 * nothing switched on the workout row is not written.
 */
export async function finishSession(
  database: TrainingDb,
  sessionId: string,
  options: FinishOptions = {},
): Promise<FinishOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets, database.templates];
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
      await database.sessions.update(sessionId, {
        status: 'finished',
        endedAt,
        durationSeconds: sessionDurationSeconds(session.startedAt, endedAt),
      });

      let appliedChanges = 0;
      const keys = new Set(options.acceptedChangeKeys ?? []);
      if (keys.size > 0 && session.sourceTemplateId !== null && session.baseSlots !== null) {
        const template = await database.templates.get(session.sourceTemplateId);
        if (template) {
          const cards = await database.sessionExercises
            .where('sessionId')
            .equals(sessionId)
            .toArray();
          const withSets = new Set(sets.map((entry) => entry.sessionExerciseId));
          const offered = offeredChanges(
            template,
            session.baseSlots,
            cards.map((card) => ({
              id: card.id,
              slotId: card.slotId,
              exerciseId: card.exerciseId,
              order: card.order,
              hasSets: withSets.has(card.id),
            })),
          );
          const resolved = resolveTemplateChanges(
            template,
            offered,
            keys,
            newId,
            (options.now ?? Date.now)(),
          );
          if (resolved.template !== template) {
            await database.templates.put(resolved.template);
            appliedChanges = resolved.applied.length;
          }
        }
      }
      return { kind: 'finished', endedAt, appliedChanges };
    });
  } catch (error) {
    // Only the error name is logged: never a label, an exercise name or a value.
    console.warn('Session could not be finished:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

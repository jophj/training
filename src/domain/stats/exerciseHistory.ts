import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from './bodyweight';
import { volumeCentikg } from './volume';

/** One finished session as one exercise's history shows it. */
export type ExerciseSessionView = {
  session: Session;
  /** This exercise's sets in the session, in set order, warm-ups included. */
  sets: SetEntry[];
  /** The bodyweight in force on the session's own date; 0 when no entry exists. */
  bodyweightCentikg: number;
  /** Working volume of this exercise in the session, in centikg. */
  volumeCentikg: number;
};

function newerFirst(a: Session, b: Session): number {
  if (a.startedAt !== b.startedAt) return b.startedAt - a.startedAt;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * The sessions of one exercise, newest first by `startedAt`, equal values by id descending, so two
 * sessions on the same day stay two entries in a stable order. The volume is computed with the
 * exercise's current load type, as the live card does (EXER-04).
 */
export function exerciseSessions(
  input: Pick<ExerciseHistoryInput, 'sessions' | 'bodyweights'>,
  loadType: LoadType,
): ExerciseSessionView[] {
  return input.sessions
    .map(({ session, sets }) => {
      const bodyweightCentikg = bodyweightOnOrBefore(
        input.bodyweights,
        session.localDate,
        session.timezone,
      ).weightCentikg;
      return {
        session,
        sets,
        bodyweightCentikg,
        volumeCentikg: volumeCentikg(sets, () => loadType, bodyweightCentikg),
      };
    })
    .sort((a, b) => newerFirst(a.session, b.session));
}

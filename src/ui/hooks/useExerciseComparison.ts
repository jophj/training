import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { type LastTime, lastTimeFor, loadBodyweights } from '../../db/comparisonRepo';
import { type Bodyweight, db, type LoadType, type Session } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { bodyweightOnOrBefore } from '../../domain/stats/bodyweight';
import {
  type ExerciseFigures,
  exerciseFigures,
  type LastTimeSummary,
  lastTimeSummary,
} from '../../domain/stats/exerciseComparison';

const LOADING = 'loading' as const;
const QUERY_FAILED = 'error' as const;

export type ExerciseComparisonData = {
  kind: 'ready';
  loadType: LoadType;
  /** This session's figures for the exercise, computed from the live card. */
  current: ExerciseFigures;
  /** The last finished session containing the exercise, valued with its own bodyweight. */
  last: (LastTime & { figures: ExerciseFigures; summary: LastTimeSummary | null }) | null;
  /** The bodyweight in force on this session's date. */
  bodyweight: { weightCentikg: number; known: boolean; measuredAt: number | null };
};

type Answer = { session: Session | undefined; last: LastTime | null; bodyweights: Bodyweight[] };

/**
 * One exercise card's comparison with last time (LOG-04, EXER-04): last time's session and sets
 * (`lastTimeFor`, the same walk as the wheel prefill) and the bodyweight entries come from one live
 * query per card; this session's figures are computed in render from the already live `card`, so
 * logging a set never re-reads history for them. Each session's figures use the bodyweight of its
 * own date and the exercise's current `loadType`. A failure becomes the 'error' sentinel instead of
 * throwing into the screen; the default is 'loading', so nothing renders before the query answers.
 */
export function useExerciseComparison(
  card: SessionCard,
): typeof LOADING | { kind: 'error' } | ExerciseComparisonData {
  const { sessionId, exerciseId } = card.sessionExercise;
  const answer = useLiveQuery(
    async (): Promise<Answer | typeof QUERY_FAILED> => {
      try {
        const [session, last, bodyweights] = await Promise.all([
          db.sessions.get(sessionId),
          lastTimeFor(db, exerciseId, sessionId),
          loadBodyweights(db),
        ]);
        return { session, last, bodyweights };
      } catch {
        return QUERY_FAILED;
      }
    },
    [sessionId, exerciseId],
    LOADING,
  );

  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  const ready = answer === LOADING || answer === QUERY_FAILED ? null : answer;
  return useMemo(() => {
    if (ready === null) return answer === QUERY_FAILED ? { kind: 'error' as const } : LOADING;
    const { session, last, bodyweights } = ready;
    const own = bodyweightOnOrBefore(
      bodyweights,
      session?.localDate ?? '',
      session?.timezone ?? 'UTC',
    );
    let lastData: ExerciseComparisonData['last'] = null;
    if (last !== null) {
      const lastBodyweight = bodyweightOnOrBefore(
        bodyweights,
        last.session.localDate,
        last.session.timezone,
      );
      lastData = {
        ...last,
        figures: exerciseFigures(last.sets, loadType, lastBodyweight.weightCentikg),
        summary: lastTimeSummary(last.sets, loadType, lastBodyweight.weightCentikg),
      };
    }
    return {
      kind: 'ready' as const,
      loadType,
      current: exerciseFigures(card.sets, loadType, own.weightCentikg),
      last: lastData,
      bodyweight: own,
    };
  }, [answer, ready, card.sets, loadType]);
}

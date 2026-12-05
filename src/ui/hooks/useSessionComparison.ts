import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { type Baseline, findBaseline, loadBodyweights } from '../../db/comparisonRepo';
import { type Bodyweight, db, type LoadType } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { bodyweightOnOrBefore } from '../../domain/stats/bodyweight';
import { isWorkingSet, volumeCentikg } from '../../domain/stats/volume';

const LOADING = 'loading' as const;
const QUERY_FAILED = 'error' as const;

export type SessionComparison =
  | typeof LOADING
  | { kind: 'error' }
  | {
      kind: 'ready';
      /** This session's working volume, centikg. */
      currentCentikg: number;
      /** The same-label baseline, or null for the no-baseline state. */
      baseline: { session: Baseline['session']; totalCentikg: number } | null;
      /** A bodyweight exercise has working sets but no bodyweight entry exists. */
      bodyweightMissing: boolean;
    };

type Answer = { baseline: Baseline | null; bodyweights: Bodyweight[] };

/**
 * The live session's volume against the newest finished session with the same label (SESS-05),
 * with bodyweight exercises counting the bodyweight in force on each session's own date (EXER-04).
 * The baseline and the bodyweight entries come from one live query keyed on the session's current
 * labelKey, so a label change mid-session follows at once; the current figure is computed in render
 * from the already live `view`. The querier never throws: a failure becomes the 'error' sentinel so
 * the card shows its error line instead of blanking the screen. Nothing is stored; every figure,
 * including the resolved bodyweight, is computed here on read.
 */
export function useSessionComparison(view: SessionView): SessionComparison {
  const { labelKey, id } = view.session;
  const answer = useLiveQuery(
    async (): Promise<Answer | typeof QUERY_FAILED> => {
      try {
        const [baseline, bodyweights] = await Promise.all([
          findBaseline(db, labelKey, id),
          loadBodyweights(db),
        ]);
        return { baseline, bodyweights };
      } catch {
        return QUERY_FAILED;
      }
    },
    [labelKey, id],
    LOADING,
  );

  const bodyweights =
    answer === LOADING || answer === QUERY_FAILED ? undefined : answer.bodyweights;
  const current = useMemo(() => {
    const loadTypes = new Map<string, LoadType>();
    for (const card of view.cards) {
      loadTypes.set(card.sessionExercise.exerciseId, card.exercise?.loadType ?? 'external');
    }
    const sets = view.cards.flatMap((card) => card.sets);
    const { session } = view;
    const bodyweight = bodyweightOnOrBefore(bodyweights ?? [], session.localDate, session.timezone);
    return {
      currentCentikg: volumeCentikg(
        sets,
        (exerciseId) => loadTypes.get(exerciseId) ?? 'external',
        bodyweight.weightCentikg,
      ),
      // Only a bodyweight exercise with a working set needs a bodyweight to be counted correctly.
      needsBodyweight: sets.some(
        (entry) => isWorkingSet(entry) && loadTypes.get(entry.exerciseId) === 'bodyweight',
      ),
      bodyweightKnown: bodyweight.known,
    };
  }, [view, bodyweights]);

  if (answer === LOADING) return LOADING;
  if (answer === QUERY_FAILED) return { kind: 'error' };

  const { baseline } = answer;
  let baselineSummary: { session: Baseline['session']; totalCentikg: number } | null = null;
  if (baseline !== null) {
    // The baseline session is valued with the bodyweight of ITS OWN date and zone, never today's.
    const own = bodyweightOnOrBefore(
      answer.bodyweights,
      baseline.session.localDate,
      baseline.session.timezone,
    );
    baselineSummary = {
      session: baseline.session,
      totalCentikg: volumeCentikg(
        baseline.sets,
        (exerciseId) => baseline.exercises.get(exerciseId)?.loadType ?? 'external',
        own.weightCentikg,
      ),
    };
  }
  return {
    kind: 'ready',
    currentCentikg: current.currentCentikg,
    baseline: baselineSummary,
    bodyweightMissing: current.needsBodyweight && !current.bodyweightKnown,
  };
}

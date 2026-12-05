import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { type Baseline, findBaseline } from '../../db/comparisonRepo';
import { db, type LoadType } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { volumeCentikg } from '../../domain/stats/volume';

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

/**
 * The live session's volume against the newest finished session with the same label (SESS-05).
 * The baseline comes from one live query keyed on the session's current labelKey, so a label
 * change mid-session follows at once; the current figure is computed in render from the already
 * live `view`. The querier never throws: a failure becomes the 'error' sentinel so the card shows
 * its error line instead of blanking the screen. Nothing is stored; every figure is computed here.
 */
export function useSessionComparison(view: SessionView): SessionComparison {
  const { labelKey, id } = view.session;
  const answer = useLiveQuery(
    async () => {
      try {
        return await findBaseline(db, labelKey, id);
      } catch {
        return QUERY_FAILED;
      }
    },
    [labelKey, id],
    LOADING,
  );

  const currentCentikg = useMemo(() => {
    const loadTypes = new Map<string, LoadType>();
    for (const card of view.cards) {
      loadTypes.set(card.sessionExercise.exerciseId, card.exercise?.loadType ?? 'external');
    }
    const sets = view.cards.flatMap((card) => card.sets);
    return volumeCentikg(sets, (exerciseId) => loadTypes.get(exerciseId) ?? 'external', 0);
  }, [view.cards]);

  if (answer === LOADING) return LOADING;
  if (answer === QUERY_FAILED) return { kind: 'error' };
  if (answer === null) {
    return { kind: 'ready', currentCentikg, baseline: null, bodyweightMissing: false };
  }
  const totalCentikg = volumeCentikg(
    answer.sets,
    (exerciseId) => answer.exercises.get(exerciseId)?.loadType ?? 'external',
    0,
  );
  return {
    kind: 'ready',
    currentCentikg,
    baseline: { session: answer.session, totalCentikg },
    bodyweightMissing: false,
  };
}

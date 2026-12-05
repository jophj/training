import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../../db/schema';
import { loadStatsInput } from '../../db/statsRepo';
import { prepareStats, type StatsBase, type StatsInput } from '../../domain/stats/statsBase';
import { loadWindowStart, type RangeId, weekStart, type YMD } from '../../domain/stats/weeks';

const LOADING = 'loading' as const;
const QUERY_FAILED = 'error' as const;

export type StatsState = typeof LOADING | { kind: 'error' } | { kind: 'ready'; base: StatsBase };

/**
 * The live Stats base (D-17, D-18). One read-only query keyed by the load window start; the folds
 * run in `useMemo` from its answer, so changing the range re-folds without a new read when the
 * window is the same. A failure becomes the 'error' state instead of throwing into render (a
 * throwing querier terminates the observable); the default is 'loading', so nothing renders before
 * the first answer. On a dependency change `useLiveQuery` keeps the previous answer until the new
 * one arrives, so a range switch never blanks the screen.
 */
export function useStats(rangeId: RangeId, deviceToday: YMD): StatsState {
  const from = loadWindowStart(weekStart(deviceToday), rangeId);
  const answer = useLiveQuery(
    async (): Promise<StatsInput | typeof QUERY_FAILED> => {
      try {
        return await loadStatsInput(db, from);
      } catch {
        return QUERY_FAILED;
      }
    },
    [from],
    LOADING,
  );

  return useMemo((): StatsState => {
    if (answer === LOADING) return LOADING;
    if (answer === QUERY_FAILED) return { kind: 'error' };
    try {
      return { kind: 'ready', base: prepareStats(answer, deviceToday, rangeId) };
    } catch {
      return { kind: 'error' };
    }
  }, [answer, deviceToday, rangeId]);
}

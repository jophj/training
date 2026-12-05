import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef } from 'react';
import { db } from '../../db/schema';
import { loadStatsInput } from '../../db/statsRepo';
import { prepareStats, type StatsBase, type StatsInput } from '../../domain/stats/statsBase';
import { loadWindowStart, type RangeId, weekStart, type YMD } from '../../domain/stats/weeks';

const LOADING = 'loading' as const;
const QUERY_FAILED = 'error' as const;
const STALE = 'stale' as const;

export type StatsState = typeof LOADING | { kind: 'error' } | { kind: 'ready'; base: StatsBase };

/**
 * The live Stats base (D-17, D-18). One read-only query keyed by the load window start; the folds
 * run in `useMemo` from its answer. A failure becomes the 'error' state instead of throwing into
 * render (a throwing querier terminates the observable); the default is 'loading', so nothing
 * renders before the first answer.
 *
 * On a range or week change `useLiveQuery` keeps the previous answer until the new one arrives,
 * but that answer may cover a narrower window than the new range needs. It is recognised by its
 * `from` and not folded again: the last ready state is returned instead, so the previous figures
 * stay on screen (no spinner, no blank, no figures from a window that is too short) until the new
 * result arrives. `base.range.id` always names the range the figures belong to.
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

  const fresh = useMemo((): StatsState | typeof STALE => {
    if (answer === LOADING) return LOADING;
    if (answer === QUERY_FAILED) return { kind: 'error' };
    if (answer.from !== from) return STALE;
    try {
      return { kind: 'ready', base: prepareStats(answer, deviceToday, rangeId) };
    } catch {
      return { kind: 'error' };
    }
  }, [answer, from, deviceToday, rangeId]);

  const lastReady = useRef<StatsState | null>(null);
  useEffect(() => {
    if (typeof fresh === 'object' && fresh.kind === 'ready') lastReady.current = fresh;
  }, [fresh]);

  if (fresh === STALE) return lastReady.current ?? LOADING;
  return fresh;
}

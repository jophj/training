import { useEffect, useMemo, useRef } from 'react';
import { prepareStats, type StatsBase } from '../../domain/stats/statsBase';
import type { RangeId, YMD } from '../../domain/stats/weeks';
import { FAILED, LOADING, useLiveData } from '../data/liveData';
import { statsFrom, statsQuery } from '../data/queries';

const STALE = 'stale' as const;

export type StatsState = typeof LOADING | { kind: 'error' } | { kind: 'ready'; base: StatsBase };

/**
 * The live Stats base (D-17, D-18). One read-only query keyed by the load window start; the folds
 * run in `useMemo` from its answer. A failure becomes the 'error' state instead of throwing into
 * render (a throwing querier terminates the observable); the default is 'loading', so nothing
 * renders before the first answer.
 *
 * On a range or week change `useLiveData` keeps the previous answer until the new one arrives,
 * but that answer may cover a narrower window than the new range needs. It is recognised by its
 * `from` and not folded again: the last ready state is returned instead, so the previous figures
 * stay on screen (no spinner, no blank, no figures from a window that is too short) until the new
 * result arrives. `base.range.id` always names the range the figures belong to.
 */
export function useStats(rangeId: RangeId, deviceToday: YMD): StatsState {
  const from = statsFrom(deviceToday, rangeId);
  const answer = useLiveData(statsQuery(from));

  const fresh = useMemo((): StatsState | typeof STALE => {
    if (answer === LOADING) return LOADING;
    if (answer === FAILED) return { kind: 'error' };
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

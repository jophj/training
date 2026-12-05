import type { LoadType, Session, SetEntry } from '../../db/schema';
import { e1rmEligible, e1rmTenths } from './e1rm';
import { effectiveLoadCentikg } from './volume';
import { isValidYmd } from './weeks';

// The per-session top set and the e1RM series of one exercise (STAT-02, D-09). Only the Phase 3
// functions in e1rm.ts compute an e1RM; this module picks which set and which sessions.

/** The set that gave a session's best e1RM, with that e1RM in tenths of kg and the load it used. */
export type TopSet = { set: SetEntry; tenths: number; loadCentikg: number };

/**
 * The top set of one session: the eligible set with the highest e1RM, the lower index winning a
 * tie (strict `>`, the rule of `topE1rmTenths`, so the two always agree). `loadOf` gives a set's
 * effective load in centikg. Null when no set is eligible. `sets` must be in index order.
 */
export function sessionTopSet(
  sets: readonly SetEntry[],
  loadOf: (set: SetEntry) => number,
): TopSet | null {
  let top: TopSet | null = null;
  for (const set of sets) {
    if (!e1rmEligible(set)) continue;
    const loadCentikg = loadOf(set);
    const tenths = e1rmTenths(loadCentikg, set.reps, set.rirHalves);
    if (top === null || tenths > top.tenths) top = { set, tenths, loadCentikg };
  }
  return top;
}

/** One finished session's point on the trend. */
export type E1rmPoint = { session: Session; top: TopSet };

/** Chronological order of sessions: local date, then start time, then id. */
export function compareChronological(a: Session, b: Session): number {
  if (a.localDate !== b.localDate) return a.localDate < b.localDate ? -1 : 1;
  if (a.startedAt !== b.startedAt) return a.startedAt - b.startedAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * One point per session that has an eligible set, oldest first. The load of each set is its
 * effective load with the bodyweight in force on that session's date, so a point equals the live
 * card's top-set e1RM for the same session. A session whose date is not a real calendar date (an
 * imported file can hold anything) has no place on a time axis and is left out.
 */
export function e1rmSeries(
  sessions: readonly { session: Session; sets: SetEntry[]; bodyweightCentikg: number }[],
  loadType: LoadType,
): E1rmPoint[] {
  const points: E1rmPoint[] = [];
  for (const { session, sets, bodyweightCentikg } of sessions) {
    if (!isValidYmd(session.localDate)) continue;
    const top = sessionTopSet(sets, (set) =>
      effectiveLoadCentikg(loadType, set.weightCentikg, bodyweightCentikg),
    );
    if (top !== null) points.push({ session, top });
  }
  return points.sort((a, b) => compareChronological(a.session, b.session));
}

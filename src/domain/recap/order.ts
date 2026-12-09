import type { Session } from '../../db/schema';

/**
 * True when session `a` started before session `b`: by `startedAt`, equal values by id. This is the
 * inverse of `newerThan` in `comparisonRepo`, and the one ordering for every as-of rule of the recap
 * (D-06 session baseline, D-07 exercise baseline, D-08 record tags), so the three cannot disagree.
 * A session never starts before itself.
 */
export function startedBefore(
  a: Pick<Session, 'startedAt' | 'id'>,
  b: Pick<Session, 'startedAt' | 'id'>,
): boolean {
  return a.startedAt < b.startedAt || (a.startedAt === b.startedAt && a.id < b.id);
}

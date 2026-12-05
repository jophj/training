import type { SessionExercise, SetEntry } from '../../db/schema';

/** The fields of a past set the history editor may change. Time, index and ids never change. */
export type SetPatch = Partial<Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>>;

/** Sort by the numeric position, then by id so equal positions stay in a stable order. */
function byPosition<T extends { id: string }>(
  rows: readonly T[],
  position: (row: T) => number,
): T[] {
  return [...rows].sort(
    (a, b) => position(a) - position(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/**
 * The writes that make a card's sets read 0..n-1 again after a delete: sets in index order (then
 * id), only the rows whose index actually changes.
 */
export function renumberedSets(
  sets: readonly Pick<SetEntry, 'id' | 'index'>[],
): { id: string; index: number }[] {
  const changes: { id: string; index: number }[] = [];
  for (const [position, entry] of byPosition(sets, (row) => row.index).entries()) {
    if (entry.index !== position) {
      changes.push({ id: entry.id, index: position });
    }
  }
  return changes;
}

/** The same for a session's cards: order 0..n-1 by order, then id, only the rows that move. */
export function renumberedOrders(
  cards: readonly Pick<SessionExercise, 'id' | 'order'>[],
): { id: string; order: number }[] {
  const changes: { id: string; order: number }[] = [];
  for (const [position, entry] of byPosition(cards, (row) => row.order).entries()) {
    if (entry.order !== position) {
      changes.push({ id: entry.id, order: position });
    }
  }
  return changes;
}

/**
 * The `loggedAt` of a set added to a past session (D-11). It copies the highest-index set of the
 * card, so "last time", which walks `[exerciseId+loggedAt]`, never sees the new set as newer than
 * its session. A card with no sets takes the session's own start.
 */
export function pastSetStamp(
  cardSets: readonly Pick<SetEntry, 'index' | 'loggedAt'>[],
  sessionStartedAt: number,
): number {
  let last: Pick<SetEntry, 'index' | 'loggedAt'> | undefined;
  for (const entry of cardSets) {
    if (last === undefined || entry.index > last.index) {
      last = entry;
    }
  }
  return last === undefined ? sessionStartedAt : last.loggedAt;
}

/** The fields of `patch` whose value differs from the stored set. Empty when nothing changes. */
export function changedSetFields(
  set: Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>,
  patch: SetPatch,
): SetPatch {
  const changed: SetPatch = {};
  if (patch.weightCentikg !== undefined && patch.weightCentikg !== set.weightCentikg) {
    changed.weightCentikg = patch.weightCentikg;
  }
  if (patch.reps !== undefined && patch.reps !== set.reps) {
    changed.reps = patch.reps;
  }
  if (patch.rirHalves !== undefined && patch.rirHalves !== set.rirHalves) {
    changed.rirHalves = patch.rirHalves;
  }
  if (patch.kind !== undefined && patch.kind !== set.kind) {
    changed.kind = patch.kind;
  }
  return changed;
}

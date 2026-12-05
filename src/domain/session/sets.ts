import type { SetEntry, SetKind } from '../../db/schema';

/** The highest-index set, whatever the order of the list. Undefined when there is none. */
function latest(sets: readonly SetEntry[]): SetEntry | undefined {
  let best: SetEntry | undefined;
  for (const entry of sets) {
    if (best === undefined || entry.index > best.index) {
      best = entry;
    }
  }
  return best;
}

/** The index the next set of a card gets: 0 for none, otherwise one past the highest. */
export function nextSetIndex(sets: readonly SetEntry[]): number {
  const last = latest(sets);
  return last === undefined ? 0 : last.index + 1;
}

/** The set type the Log sheet opens on (D-02): the previous set's type, Normal for the first. */
export function stickyKind(sets: readonly SetEntry[]): SetKind {
  return latest(sets)?.kind ?? 'normal';
}

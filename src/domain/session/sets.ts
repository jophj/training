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

const KINDS: readonly SetKind[] = ['normal', 'warmup', 'drop'];

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/**
 * The checks every stored set value passes, shared by logging a set and editing one in history:
 * weight in centikg 0..50000, reps 1..50, rirHalves 0..10, an integer each, and a known kind.
 */
export function isValidSetValues(values: {
  weightCentikg: number;
  reps: number;
  rirHalves: number;
  kind: SetKind;
}): boolean {
  return (
    inRange(values.weightCentikg, 0, 50000) &&
    inRange(values.reps, 1, 50) &&
    inRange(values.rirHalves, 0, 10) &&
    KINDS.includes(values.kind)
  );
}

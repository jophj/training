import type { SetEntry } from '../../db/schema';

/** One row of the set grid, aligned by set number with last time's sets. */
export interface GridRow {
  /** Set number, 1-based. */
  n: number;
  /** This session's set, or null for a row still to do. */
  current: SetEntry | null;
  /** The set with the same number last time, or null beyond last time's count. */
  last: SetEntry | null;
  /** `logged` has a current set; the first row without one is `next`, the rest are `pending`. */
  state: 'logged' | 'pending' | 'next';
}

function byIndex(sets: readonly SetEntry[]): SetEntry[] {
  return [...sets].sort((a, b) => a.index - b.index);
}

/**
 * The grid's rows: this session's sets first, then one pending row per remaining last-time set,
 * all aligned by set number. Last time's warm-ups are included. The first pending row is the next
 * row; with no pending rows there is none. Pure.
 */
export function buildGridRows(
  currentSets: readonly SetEntry[],
  lastSets: readonly SetEntry[],
): GridRow[] {
  const current = byIndex(currentSets);
  const last = byIndex(lastSets);
  const rows: GridRow[] = [];
  let nextAssigned = false;
  for (let i = 0; i < Math.max(current.length, last.length); i += 1) {
    const set = current[i] ?? null;
    let state: GridRow['state'] = 'logged';
    if (set === null) {
      state = nextAssigned ? 'pending' : 'next';
      nextAssigned = true;
    }
    rows.push({ n: i + 1, current: set, last: last[i] ?? null, state });
  }
  return rows;
}

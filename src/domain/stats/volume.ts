import type { LoadType, SetEntry } from '../../db/schema';

// Shared volume math (SESS-05, EXER-04). Integers in centikg until display: rounding happens only
// in `wholeKg` and `remainderDisplay`, never inside a total. Phases 4 and 5 reuse these functions.

/** A working set is every set except a warm-up (normal and drop sets both count). */
export function isWorkingSet(set: Pick<SetEntry, 'kind'>): boolean {
  return set.kind !== 'warmup';
}

/**
 * The load one rep moves, in centikg. A bodyweight exercise adds the recorded bodyweight to the
 * added load; 'assisted' behaves as external until assisted exercises exist (EXER-05).
 */
export function effectiveLoadCentikg(
  loadType: LoadType,
  weightCentikg: number,
  bodyweightCentikg: number,
): number {
  return loadType === 'bodyweight' ? bodyweightCentikg + weightCentikg : weightCentikg;
}

/** Sum of effective load x reps over the working sets, in centikg. */
export function volumeCentikg(
  sets: readonly SetEntry[],
  loadTypeOf: (exerciseId: string) => LoadType,
  bodyweightCentikg: number,
): number {
  let total = 0;
  for (const entry of sets) {
    if (!isWorkingSet(entry)) continue;
    total +=
      effectiveLoadCentikg(loadTypeOf(entry.exerciseId), entry.weightCentikg, bodyweightCentikg) *
      entry.reps;
  }
  return total;
}

/** Whole kg for display, half up. */
export function wholeKg(centi: number): number {
  return Math.floor((centi + 50) / 100);
}

/**
 * Bar geometry as fractions of the track. The marker sits at 87.5% until the total passes 114% of
 * last time; beyond that the fill is full and the marker moves left. With no last time there is
 * nothing to draw (the card hides the bar).
 */
export function barFractions(
  lastCenti: number,
  currentCenti: number,
): { fill: number; marker: number } {
  if (lastCenti <= 0) {
    return { fill: 0, marker: 0 };
  }
  const scale = Math.max(lastCenti / 0.875, currentCenti);
  return { fill: currentCenti / scale, marker: lastCenti / scale };
}

/**
 * The difference to last time for display. Below it the remainder is rounded up, so something
 * left never reads "0 to go"; at or above it the surplus is rounded down, and equal reads +0.
 */
export function remainderDisplay(
  lastCenti: number,
  currentCenti: number,
): { kind: 'to-go' | 'over'; kg: number } {
  const diff = lastCenti - currentCenti;
  return diff > 0
    ? { kind: 'to-go', kg: Math.ceil(diff / 100) }
    : // `+ 0` turns the -0 of an exact match into 0, which would otherwise format as "-0".
      { kind: 'over', kg: Math.floor(-diff / 100) + 0 };
}

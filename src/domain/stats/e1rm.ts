import type { SetEntry } from '../../db/schema';

// Estimated one-rep max (LOG-04, EXER-04): Epley on effective reps, reps + RIR. Integer arithmetic
// in centikg and tenths of kg, rounded half up at the tenth only. Phase 5 reuses these functions.

/**
 * Whether a set counts toward an e1RM: a working set with at least one rep and at most 10
 * effective reps (reps + RIR), where the estimate is still meaningful. Imported sets can carry
 * 0 reps, which would otherwise read as a zero or inflated estimate.
 */
export function e1rmEligible(set: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>): boolean {
  return set.kind !== 'warmup' && set.reps >= 1 && 2 * set.reps + set.rirHalves <= 20;
}

/**
 * Epley e1RM in tenths of kg, half up: `load x (1 + r / 30)` with `r = reps + RIR`, except that
 * `r = 1` returns the load itself. `loadCentikg` is the EFFECTIVE load (bodyweight included).
 */
export function e1rmTenths(loadCentikg: number, reps: number, rirHalves: number): number {
  const twice = 2 * reps + rirHalves; // twice the effective reps
  if (twice === 2) return Math.floor((loadCentikg + 5) / 10);
  return Math.floor((loadCentikg * (60 + twice) + 300) / 600);
}

/**
 * The best e1RM among the eligible sets, in tenths of kg, or null when none is eligible.
 * `loadOf` gives a set's effective load in centikg.
 */
export function topE1rmTenths(
  sets: readonly SetEntry[],
  loadOf: (set: SetEntry) => number,
): number | null {
  let best: number | null = null;
  for (const entry of sets) {
    if (!e1rmEligible(entry)) continue;
    const tenths = e1rmTenths(loadOf(entry), entry.reps, entry.rirHalves);
    if (best === null || tenths > best) best = tenths;
  }
  return best;
}

/** Tenths of kg with one decimal: 1073 reads "107.3". */
export function formatTenths(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

/**
 * The difference between two e1RMs, computed from the rounded tenths so the three displayed
 * numbers agree: "+0.6", "−1.2" (U+2212) or "0.0".
 */
export function formatDeltaTenths(thisTenths: number, lastTenths: number): string {
  const diff = thisTenths - lastTenths;
  if (diff === 0) return '0.0';
  return `${diff > 0 ? '+' : '−'}${(Math.abs(diff) / 10).toFixed(1)}`;
}

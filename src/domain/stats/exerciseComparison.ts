import type { LoadType, SetEntry } from '../../db/schema';
import { topE1rmTenths } from './e1rm';
import { effectiveLoadCentikg, isWorkingSet, volumeCentikg } from './volume';

// Per-exercise figures for the expanded card (LOG-04, EXER-04). Integers in centikg until display.

/** What one exercise did in one session. */
export type ExerciseFigures = {
  /** Working volume, centikg, bodyweight included for a bodyweight exercise. */
  volumeCentikg: number;
  /** Best estimated 1RM of the eligible sets, tenths of kg; null when no set is eligible. */
  topE1rmTenths: number | null;
  /** Number of working (non warm-up) sets. */
  workingCount: number;
};

/**
 * The figures of one exercise's `sets` in one session. `bodyweightCentikg` is the bodyweight in
 * force on that session's own date; it only matters for a bodyweight `loadType`.
 */
export function exerciseFigures(
  sets: readonly SetEntry[],
  loadType: LoadType,
  bodyweightCentikg: number,
): ExerciseFigures {
  return {
    volumeCentikg: volumeCentikg(sets, () => loadType, bodyweightCentikg),
    topE1rmTenths: topE1rmTenths(sets, (entry) =>
      effectiveLoadCentikg(loadType, entry.weightCentikg, bodyweightCentikg),
    ),
    workingCount: sets.filter(isWorkingSet).length,
  };
}

/** One line's worth of last time: what the collapsed card says about the previous session. */
export type LastTimeSummary =
  | { kind: 'uniform'; count: number; reps: number; weightCentikg: number; rirHalves: number }
  | { kind: 'mixed'; count: number; reps: number; weightCentikg: number; rirHalves: number }
  | { kind: 'warmup-only' };

/**
 * What last time's sets say in one line (collapsed card). The working sets decide: all alike gives
 * the uniform form ("3 x 10 @ 30 kg"); otherwise the heaviest set by effective load, ties by more
 * reps, then the earlier set. Warm-ups only gives the warm-up form, no sets gives null. The loads
 * named are the logged ones (added load for a bodyweight exercise), ranked by effective load.
 */
export function lastTimeSummary(
  sets: readonly SetEntry[],
  loadType: LoadType,
  bodyweightCentikg: number,
): LastTimeSummary | null {
  if (sets.length === 0) return null;
  const working = sets.filter(isWorkingSet);
  const first = working[0];
  if (first === undefined) return { kind: 'warmup-only' };

  const uniform = working.every(
    (entry) =>
      entry.weightCentikg === first.weightCentikg &&
      entry.reps === first.reps &&
      entry.rirHalves === first.rirHalves,
  );
  if (uniform) {
    return {
      kind: 'uniform',
      count: working.length,
      reps: first.reps,
      weightCentikg: first.weightCentikg,
      rirHalves: first.rirHalves,
    };
  }

  const loadOf = (entry: SetEntry) =>
    effectiveLoadCentikg(loadType, entry.weightCentikg, bodyweightCentikg);
  let top = first;
  for (const entry of working) {
    if (loadOf(entry) > loadOf(top) || (loadOf(entry) === loadOf(top) && entry.reps > top.reps)) {
      top = entry;
    }
  }
  return {
    kind: 'mixed',
    count: working.length,
    reps: top.reps,
    weightCentikg: top.weightCentikg,
    rirHalves: top.rirHalves,
  };
}

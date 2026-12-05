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

// Placeholder for the RED commit of 03-04 task 3: the tests compile and fail on their assertions.
export function lastTimeSummary(
  _sets: readonly SetEntry[],
  _loadType: LoadType,
  _bodyweightCentikg: number,
): LastTimeSummary | null {
  return null;
}

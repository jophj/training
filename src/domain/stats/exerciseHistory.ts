import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from './bodyweight';
import { compareChronological, type E1rmPoint, e1rmSeries } from './e1rmSeries';
import { isCountableSet } from './statsBase';
import { effectiveLoadCentikg, volumeCentikg } from './volume';

/** One finished session as one exercise's history shows it. */
export type ExerciseSessionView = {
  session: Session;
  /** This exercise's sets in the session, in set order, warm-ups included. */
  sets: SetEntry[];
  /** The bodyweight in force on the session's own date; 0 when no entry exists. */
  bodyweightCentikg: number;
  /** Working volume of this exercise in the session, in centikg. */
  volumeCentikg: number;
};

function newerFirst(a: Session, b: Session): number {
  if (a.startedAt !== b.startedAt) return b.startedAt - a.startedAt;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * The sessions of one exercise, newest first by `startedAt`, equal values by id descending, so two
 * sessions on the same day stay two entries in a stable order. The volume is computed with the
 * exercise's current load type, as the live card does (EXER-04).
 */
export function exerciseSessions(
  input: Pick<ExerciseHistoryInput, 'sessions' | 'bodyweights'>,
  loadType: LoadType,
): ExerciseSessionView[] {
  return input.sessions
    .map(({ session, sets }) => {
      const bodyweightCentikg = bodyweightOnOrBefore(
        input.bodyweights,
        session.localDate,
        session.timezone,
      ).weightCentikg;
      return {
        session,
        sets,
        bodyweightCentikg,
        volumeCentikg: volumeCentikg(sets, () => loadType, bodyweightCentikg),
      };
    })
    .sort((a, b) => newerFirst(a.session, b.session));
}

/** The e1RM trend of one exercise: one point per finished session with an eligible set. */
export type ExerciseTrend = {
  /** Oldest first. */
  points: E1rmPoint[];
  latest: E1rmPoint | null;
  first: E1rmPoint | null;
  /** The highest top-set e1RM; an equal best keeps the earlier session. */
  best: E1rmPoint | null;
};

/** The trend of an exercise from its session views (any order) and its current load type. */
export function exerciseTrend(
  views: readonly ExerciseSessionView[],
  loadType: LoadType,
): ExerciseTrend {
  const points = e1rmSeries(views, loadType);
  let best: E1rmPoint | null = null;
  for (const point of points) {
    if (best === null || point.top.tenths > best.top.tenths) best = point;
  }
  return {
    points,
    latest: points[points.length - 1] ?? null,
    first: points[0] ?? null,
    best,
  };
}

/** The best sets of one exercise that do not depend on e1RM. */
export type ExerciseBests = {
  /** The working set with the highest effective load. */
  heaviest: { view: ExerciseSessionView; set: SetEntry; loadCentikg: number } | null;
  /** The session with the largest working volume of this exercise. */
  bestVolume: ExerciseSessionView | null;
};

/**
 * The heaviest set (highest effective load among counted working sets; ties by more reps, then the
 * earlier set in session order and set index) and the session of largest working volume (ties:
 * the earlier session). Each is null when nothing qualifies.
 */
export function exerciseBests(
  views: readonly ExerciseSessionView[],
  loadType: LoadType,
): ExerciseBests {
  const chronological = [...views].sort((a, b) => compareChronological(a.session, b.session));
  let heaviest: ExerciseBests['heaviest'] = null;
  let bestVolume: ExerciseSessionView | null = null;
  for (const view of chronological) {
    if (
      view.volumeCentikg > 0 &&
      (bestVolume === null || view.volumeCentikg > bestVolume.volumeCentikg)
    ) {
      bestVolume = view;
    }
    for (const set of view.sets) {
      if (!isCountableSet(set)) continue;
      const loadCentikg = effectiveLoadCentikg(loadType, set.weightCentikg, view.bodyweightCentikg);
      if (
        heaviest === null ||
        loadCentikg > heaviest.loadCentikg ||
        (loadCentikg === heaviest.loadCentikg && set.reps > heaviest.set.reps)
      ) {
        heaviest = { view, set, loadCentikg };
      }
    }
  }
  return { heaviest, bestVolume };
}

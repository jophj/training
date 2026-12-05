import type { Exercise, LoadType, SetEntry } from '../../db/schema';
import { type E1rmPoint, e1rmSeries } from './e1rmSeries';
import type { StatsBase } from './statsBase';

// The per-lift e1RM list of the Stats screen (STAT-02, D-09, D-31). Pure: it folds the range
// sessions of a StatsBase. The points come from Phase 3's functions through `e1rmSeries`, so a
// Stats row, the exercise page and the live card agree.

export type E1rmLift = {
  exerciseId: string;
  /** Undefined when the exercise row no longer exists; the lift is still listed. */
  exercise: Exercise | undefined;
  loadType: LoadType;
  /** One point per range session with an eligible set, oldest first. */
  points: E1rmPoint[];
  latest: E1rmPoint;
  first: E1rmPoint;
  /** The point with the highest top-set e1RM; the earlier one on a tie. */
  best: E1rmPoint;
  sessionCount: number;
};

type SessionInput = {
  session: StatsBase['sessions'][number]['session'];
  sets: SetEntry[];
  bodyweightCentikg: number;
};

/**
 * Every exercise with at least one e1RM-eligible set in the range, ordered by the number of range
 * sessions with an eligible set (most first), then the most recently done, then the exercise id.
 * Sessions of the current week count; warm-ups and sets above 10 effective reps never do.
 */
export function e1rmLifts(base: StatsBase): E1rmLift[] {
  const inRange = new Set(base.range.weeks);
  const byExercise = new Map<string, SessionInput[]>();
  for (const facts of base.sessions) {
    if (!inRange.has(facts.week)) continue;
    const grouped = new Map<string, SetEntry[]>();
    for (const entry of facts.sets) {
      const list = grouped.get(entry.exerciseId);
      if (list) list.push(entry);
      else grouped.set(entry.exerciseId, [entry]);
    }
    for (const [exerciseId, sets] of grouped) {
      const input: SessionInput = {
        session: facts.session,
        sets,
        bodyweightCentikg: facts.bodyweightCentikg,
      };
      const list = byExercise.get(exerciseId);
      if (list) list.push(input);
      else byExercise.set(exerciseId, [input]);
    }
  }

  const lifts: E1rmLift[] = [];
  for (const [exerciseId, inputs] of byExercise) {
    const loadType = base.loadTypeOf(exerciseId);
    const points = e1rmSeries(inputs, loadType);
    const first = points[0];
    const latest = points[points.length - 1];
    if (first === undefined || latest === undefined) continue;
    let best = first;
    for (const point of points) {
      if (point.top.tenths > best.top.tenths) best = point;
    }
    lifts.push({
      exerciseId,
      exercise: base.exerciseById.get(exerciseId),
      loadType,
      points,
      latest,
      first,
      best,
      sessionCount: points.length,
    });
  }

  return lifts.sort((a, b) => {
    if (a.sessionCount !== b.sessionCount) return b.sessionCount - a.sessionCount;
    const sessionA = a.latest.session;
    const sessionB = b.latest.session;
    if (sessionA.localDate !== sessionB.localDate) {
      return sessionA.localDate < sessionB.localDate ? 1 : -1;
    }
    if (sessionA.startedAt !== sessionB.startedAt) return sessionB.startedAt - sessionA.startedAt;
    return a.exerciseId < b.exerciseId ? -1 : a.exerciseId > b.exerciseId ? 1 : 0;
  });
}

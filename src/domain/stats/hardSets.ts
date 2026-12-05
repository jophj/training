import type { SetEntry } from '../../db/schema';
import { GROUP_ORDER, groupOf, type MuscleGroup } from './muscleGroups';
import { divRound, ratioTenths } from './rounding';
import { isCountableSet, type StatsBase } from './statsBase';
import { volumeCentikg, wholeKg } from './volume';

// STAT-03 / STAT-05: hard sets and volume per muscle group, per week (D-05, D-06, D-07). Pure: it
// folds the sessions of a StatsBase and the threshold the caller passes in, so changing the
// threshold recomputes in memory without touching the database.

/**
 * A hard set (D-06): a normal or drop set with at least one rep and a RIR at or below the threshold
 * (both in half-RIR). Warm-ups never count.
 */
export function isHardSet(
  set: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>,
  maxRirHalves: number,
): boolean {
  return isCountableSet(set) && set.rirHalves <= maxRirHalves;
}

export type MuscleRowFigures = {
  group: MuscleGroup;
  /** Hard sets per week over the complete weeks, in tenths; null with no complete week. */
  hardTenths: number | null;
  /** The same over the window before the range; null when there is no comparison. */
  previousHardTenths: number | null;
  /** Working volume per week over the complete weeks, whole kg; null with no complete week. */
  volumeKg: number | null;
  previousVolumeKg: number | null;
};

export type MuscleFigures = {
  /** Chest .. Core in the fixed order, then Other only when a set in the range maps to it. */
  rows: MuscleRowFigures[];
  /** Any session inside the range weeks. */
  hasSessions: boolean;
  completeWeekCount: number;
  /** The window before the range holds at least one session to compare with. */
  hasComparison: boolean;
};

type Totals = { hard: number; centi: number };

function emptyTotals(): Totals {
  return { hard: 0, centi: 0 };
}

/**
 * The weekly hard-set and volume averages of every muscle group (D-05). A set counts toward the
 * display group of its exercise's primary muscle, read live: a missing exercise row counts toward
 * Other, an archived one toward its group. Each figure is rounded once, half up, from integers.
 */
export function muscleFigures(base: StatsBase, maxRirHalves: number): MuscleFigures {
  const { range } = base;
  const complete = new Set(range.completeWeeks);
  const inRange = new Set(range.weeks);
  const previousWeeks = range.previousWeeks ?? [];
  const previous = new Set(previousWeeks);

  const current = new Map<MuscleGroup, Totals>();
  const before = new Map<MuscleGroup, Totals>();
  let hasSessions = false;
  let hasPreviousSession = false;
  let hasOther = false;

  for (const facts of base.sessions) {
    const week = facts.week;
    const inCurrentRange = inRange.has(week);
    const inComplete = complete.has(week);
    const inPrevious = previous.has(week);
    if (!inCurrentRange && !inPrevious) continue;
    if (inCurrentRange) hasSessions = true;
    if (inPrevious) hasPreviousSession = true;

    const byGroup = new Map<MuscleGroup, SetEntry[]>();
    for (const entry of facts.sets) {
      const group = groupOf(base.exerciseById.get(entry.exerciseId)?.primaryMuscle);
      if (inCurrentRange && group === 'other' && isCountableSet(entry)) hasOther = true;
      const list = byGroup.get(group);
      if (list) list.push(entry);
      else byGroup.set(group, [entry]);
    }

    const target = inComplete ? current : inPrevious ? before : null;
    if (target === null) continue;
    for (const [group, sets] of byGroup) {
      const totals = target.get(group) ?? emptyTotals();
      for (const entry of sets) {
        if (isHardSet(entry, maxRirHalves)) totals.hard += 1;
      }
      totals.centi += volumeCentikg(sets, base.loadTypeOf, facts.bodyweightCentikg);
      target.set(group, totals);
    }
  }

  const completeCount = range.completeWeeks.length;
  const previousCount = previousWeeks.length;
  const hasComparison = range.previousWeeks !== null && hasPreviousSession;

  const groups: MuscleGroup[] = hasOther ? [...GROUP_ORDER, 'other'] : [...GROUP_ORDER];
  const rows = groups.map((group): MuscleRowFigures => {
    const now = current.get(group) ?? emptyTotals();
    const then = before.get(group) ?? emptyTotals();
    return {
      group,
      hardTenths: completeCount > 0 ? ratioTenths(now.hard, completeCount) : null,
      previousHardTenths: hasComparison ? ratioTenths(then.hard, previousCount) : null,
      volumeKg: completeCount > 0 ? wholeKg(divRound(now.centi, completeCount)) : null,
      previousVolumeKg: hasComparison ? wholeKg(divRound(then.centi, previousCount)) : null,
    };
  });

  return { rows, hasSessions, completeWeekCount: completeCount, hasComparison };
}

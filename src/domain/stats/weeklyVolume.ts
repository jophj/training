import { divRound, pctChange } from './rounding';
import type { StatsBase } from './statsBase';
import { volumeCentikg, wholeKg } from './volume';
import type { YMD } from './weeks';

// STAT-01: weekly working volume (D-04, D-05). The volume of a session is Phase 3's
// `volumeCentikg`, unchanged, with that session's own bodyweight. Weeks are summed, so the order
// of sessions inside a week never changes a figure.

export type WeeklyVolume = {
  /** Every range week, oldest first, zero weeks included. */
  weeks: { week: YMD; kg: number }[];
  /** This week so far, whole kg. */
  currentKg: number;
  /** Mean of the complete weeks in whole kg; null when the range has none. */
  averageKg: number | null;
  completeWeekCount: number;
  /** Whole percent from the rounded figures; null with no complete week or a mean of 0. */
  changePct: number | null;
  /** Any kept session inside the range weeks. */
  hasSessions: boolean;
};

export function weeklyVolume(base: StatsBase): WeeklyVolume {
  const { range } = base;
  const centiByWeek = new Map<string, number>(range.weeks.map((week) => [week, 0]));
  let hasSessions = false;
  for (const facts of base.sessions) {
    const current = centiByWeek.get(facts.week);
    if (current === undefined) continue;
    hasSessions = true;
    centiByWeek.set(
      facts.week,
      current + volumeCentikg(facts.sets, base.loadTypeOf, facts.bodyweightCentikg),
    );
  }

  const weeks = range.weeks.map((week) => ({ week, kg: wholeKg(centiByWeek.get(week) ?? 0) }));
  const currentKg = weeks.find((entry) => entry.week === range.currentWeek)?.kg ?? 0;
  const completeWeekCount = range.completeWeeks.length;
  let averageKg: number | null = null;
  if (completeWeekCount > 0) {
    let total = 0;
    for (const week of range.completeWeeks) total += centiByWeek.get(week) ?? 0;
    averageKg = wholeKg(divRound(total, completeWeekCount));
  }
  return {
    weeks,
    currentKg,
    averageKg,
    completeWeekCount,
    changePct: pctChange(currentKg, averageKg),
    hasSessions,
  };
}

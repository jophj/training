import { ratioTenths } from './rounding';
import type { StatsBase } from './statsBase';
import { addDays, addWeeks, denseWeeks, gapDays, type YMD } from './weeks';

// STAT-07 / STAT-08: attendance against the weekly session target (D-10, D-11, D-34). Pure: it
// folds the finished sessions of a StatsBase. Every finished session counts, two on one day count
// twice, and the active session is not in the base at all. A session dated after the display today
// is never dropped: the base already placed it at the display today (`facts.date`), so it joins the
// current week and fills today's cell, and it can neither open a gap nor add a calendar row.

export type CalendarDay = { date: YMD; state: 'trained' | 'rest' | 'future'; today: boolean };

export type CalendarWeek = { week: YMD; days: CalendarDay[]; sessionCount: number };

export type Attendance = {
  /** Finished sessions per complete week of the range, in tenths; null with no complete week. */
  perWeekTenths: number | null;
  /** Complete weeks with at least `target` sessions (k) of all complete weeks (n); null with none. */
  atTarget: { k: number; n: number } | null;
  /** The longest run of days without training, open gap included; null before any session. */
  longestGap: number | null;
  /** Finished sessions in the current week, future-dated ones folded in. */
  thisWeekCount: number;
  /** The 12 weeks ending with the current week, oldest first, whatever the range. */
  calendar: CalendarWeek[];
  /** Distinct trained days in the calendar. */
  trainedDays: number;
};

const CALENDAR_WEEKS = 12;

export function attendance(base: StatsBase, target: number): Attendance {
  const { range } = base;

  const sessionsByWeek = new Map<YMD, number>();
  const trainedDates = new Set<YMD>();
  for (const facts of base.sessions) {
    sessionsByWeek.set(facts.week, (sessionsByWeek.get(facts.week) ?? 0) + 1);
    trainedDates.add(facts.date);
  }

  const completeCount = range.completeWeeks.length;
  let perWeekTenths: number | null = null;
  let atTarget: Attendance['atTarget'] = null;
  if (completeCount > 0) {
    let total = 0;
    let reached = 0;
    for (const week of range.completeWeeks) {
      const count = sessionsByWeek.get(week) ?? 0;
      total += count;
      if (count >= target) reached += 1;
    }
    perWeekTenths = ratioTenths(total, completeCount);
    atTarget = { k: reached, n: completeCount };
  }

  // The training dates of the range, with the newest one before it as the left edge (D-11).
  const inRange = new Set(range.weeks);
  const dates = new Set<YMD>();
  for (const facts of base.sessions) {
    if (inRange.has(facts.week)) dates.add(facts.date);
  }
  if (base.lastTrainingBeforeRange !== null) dates.add(base.lastTrainingBeforeRange);
  const ordered = [...dates].sort();
  let longestGap: number | null = null;
  const last = ordered[ordered.length - 1];
  if (last !== undefined) {
    longestGap = gapDays(last, base.today);
    for (let index = 1; index < ordered.length; index += 1) {
      const earlier = ordered[index - 1];
      const later = ordered[index];
      if (earlier === undefined || later === undefined) continue;
      longestGap = Math.max(longestGap, gapDays(earlier, later));
    }
  }

  const calendar = denseWeeks(
    addWeeks(range.currentWeek, -(CALENDAR_WEEKS - 1)),
    range.currentWeek,
  ).map(
    (week): CalendarWeek => ({
      week,
      sessionCount: sessionsByWeek.get(week) ?? 0,
      days: Array.from({ length: 7 }, (_, offset): CalendarDay => {
        const date = addDays(week, offset);
        return {
          date,
          state: trainedDates.has(date) ? 'trained' : date > base.today ? 'future' : 'rest',
          today: date === base.today,
        };
      }),
    }),
  );
  const trainedDays = calendar.reduce(
    (sum, week) => sum + week.days.filter((day) => day.state === 'trained').length,
    0,
  );

  return {
    perWeekTenths,
    atTarget,
    longestGap,
    thisWeekCount: sessionsByWeek.get(range.currentWeek) ?? 0,
    calendar,
    trainedDays,
  };
}

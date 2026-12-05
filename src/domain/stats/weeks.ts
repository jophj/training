// Calendar-date week algebra on YYYY-MM-DD strings (STAT-01, D-01, D-16). Weeks are ISO weeks,
// Monday to Sunday, keyed by the Monday's date. Everything runs on UTC day numbers
// (`Date.UTC(y, m - 1, d) / 86_400_000`), never on local Date getters or millisecond week steps, so
// a DST change or the device zone can never move a date by a day. Strings in YYYY-MM-DD form
// compare chronologically.

/** A calendar date as YYYY-MM-DD. */
export type YMD = string;

const DAY_MS = 86_400_000;

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/** Non-negative modulo. */
function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Whole days from 1970-01-01 to a YYYY-MM-DD date. Call only with a valid date. */
export function dayNumber(ymd: YMD): number {
  const [year = 0, month = 1, day = 1] = ymd.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

/** The YYYY-MM-DD date of a day number. */
export function fromDayNumber(day: number): YMD {
  const date = new Date(day * DAY_MS);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** True for a real calendar date written YYYY-MM-DD (rejects 2026-02-30 and 2026-13-01). */
export function isValidYmd(value: unknown): value is YMD {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return fromDayNumber(dayNumber(value)) === value;
}

/** The date `days` calendar days after `ymd` (negative goes back). */
export function addDays(ymd: YMD, days: number): YMD {
  return fromDayNumber(dayNumber(ymd) + days);
}

/** Monday-based weekday index of a day number: Monday 0 .. Sunday 6 (1970-01-01 was a Thursday). */
function weekdayIndex(day: number): number {
  return mod(day + 3, 7);
}

/** The Monday of the ISO week containing `ymd`. */
export function weekStart(ymd: YMD): YMD {
  const day = dayNumber(ymd);
  return fromDayNumber(day - weekdayIndex(day));
}

/** The Monday `n` weeks after `week` (negative goes back). */
export function addWeeks(week: YMD, n: number): YMD {
  return addDays(week, 7 * n);
}

/** Every Monday from `fromWeek` to `toWeek`, inclusive, oldest first; [] when `fromWeek` is later. */
export function denseWeeks(fromWeek: YMD, toWeek: YMD): YMD[] {
  const first = dayNumber(fromWeek);
  const last = dayNumber(toWeek);
  const weeks: YMD[] = [];
  for (let day = first; day <= last; day += 7) {
    weeks.push(fromDayNumber(day));
  }
  return weeks;
}

/** Calendar days strictly between two dates, never below 0 (same or adjacent day is 0). */
export function gapDays(earlier: YMD, later: YMD): number {
  return Math.max(0, dayNumber(later) - dayNumber(earlier) - 1);
}

/** The ISO year and week number of a date (kept as a test oracle; the UI never shows it). */
export function isoWeek(ymd: YMD): { year: number; week: number } {
  const day = dayNumber(ymd);
  const thursday = day - weekdayIndex(day) + 3;
  const year = new Date(thursday * DAY_MS).getUTCFullYear();
  const januaryFirst = Date.UTC(year, 0, 1) / DAY_MS;
  return { year, week: Math.floor((thursday - januaryFirst) / 7) + 1 };
}

export type RangeId = '4w' | '12w' | '6m' | '1y';

export const RANGE_IDS: readonly RangeId[] = ['4w', '12w', '6m', '1y'];

export const RANGE_WEEKS: Readonly<Record<RangeId, number>> = {
  '4w': 4,
  '12w': 12,
  '6m': 26,
  '1y': 52,
};

export type ResolvedRange = {
  id: RangeId;
  /** The Monday of the week containing the stats today. */
  currentWeek: YMD;
  /** The range weeks, oldest first, ending with the current week; clipped to the first session. */
  weeks: YMD[];
  /** `weeks` without the (partial) current week. */
  completeWeeks: YMD[];
  /** The same number of weeks just before the range, clipped; null when none remain. */
  previousWeeks: YMD[] | null;
};

function laterOf(a: YMD, b: YMD): YMD {
  return a > b ? a : b;
}

export function earlierOf(a: YMD, b: YMD): YMD {
  return a < b ? a : b;
}

/**
 * The N weeks ending with the current week (D-03), never reaching before `firstWeek` (the week of
 * the first finished session ever). A week without sessions inside the range stays in the list
 * and counts as zero. With no finished session there are no weeks at all.
 */
export function resolveRange(id: RangeId, currentWeek: YMD, firstWeek: YMD | null): ResolvedRange {
  if (firstWeek === null) {
    return { id, currentWeek, weeks: [], completeWeeks: [], previousWeeks: null };
  }
  const n = RANGE_WEEKS[id];
  const weeks = denseWeeks(laterOf(addWeeks(currentWeek, -(n - 1)), firstWeek), currentWeek);
  const completeWeeks = weeks.filter((week) => week !== currentWeek);
  const previous = denseWeeks(
    laterOf(addWeeks(currentWeek, -(2 * n - 1)), firstWeek),
    addWeeks(currentWeek, -n),
  );
  return {
    id,
    currentWeek,
    weeks,
    completeWeeks,
    previousWeeks: previous.length === 0 ? null : previous,
  };
}

/**
 * The display today (D-01): the later of the device date and the newest finished date, so a
 * session saved after a clock correction is not in the future of the screen, but never more than
 * 2 days after the device date and never past the Sunday of the device's week. The current week
 * therefore always contains the device date.
 */
export function statsToday(deviceToday: YMD, latestFinished: YMD | null): YMD {
  const latest = latestFinished === null ? deviceToday : laterOf(deviceToday, latestFinished);
  return earlierOf(earlierOf(latest, addDays(deviceToday, 2)), addDays(weekStart(deviceToday), 6));
}

/**
 * The first date the loader reads: far enough back for the range, the window before it (twice the
 * range) and the 12-week attendance calendar.
 */
export function loadWindowStart(currentWeek: YMD, id: RangeId): YMD {
  return addWeeks(currentWeek, -(Math.max(2 * RANGE_WEEKS[id], 12) - 1));
}

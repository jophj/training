// The session clock and the stored session duration share this one definition of elapsed time: whole
// seconds from the start to an end time. The live clock passes the current time as the end; the
// stored duration passes the session's own end (its last logged set), so a stored value equals what
// the clock showed at that set.

import { formatMmSs } from './restTimer';

/** Whole seconds from `startedAt` to `endAt`; an end before the start (a clock moved back) is 0. */
export function sessionDurationSeconds(startedAt: number, endAt: number): number {
  return Math.floor(Math.max(0, endAt - startedAt) / 1000);
}

/** Whole seconds as m:ss below an hour and h:mm:ss from an hour on: 3661 is 1:01:01. */
export function formatSessionClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  if (whole < 3600) return formatMmSs(whole);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = whole % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

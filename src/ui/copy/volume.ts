import type { LoadType } from '../../db/schema';
import { formatKg } from '../../domain/units';
import { sessionCopy } from './session';

// Session volume card copy (03-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise,
// no exclamation marks, nothing that reads as a target. Passing last time changes only numbers.
// kg only.

const groupedKg = new Intl.NumberFormat('en-GB');

const sessionDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** Whole kg with a fixed en-GB thousands separator on any device locale: "6,420". */
export function formatVolumeKg(kg: number): string {
  return groupedKg.format(kg);
}

/**
 * A session's calendar date as "Mon 30 Nov", with the year appended when it is not the year of
 * `now`: "Mon 30 Nov 2025". `localDate` is the stored YYYY-MM-DD; it is formatted as UTC parts so
 * the device zone never shifts the day.
 */
export function formatSessionDate(localDate: string, now: number = Date.now()): string {
  const [year, month, day] = localDate.split('-').map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return localDate;
  }
  const text = sessionDateFormat.format(Date.UTC(year, month - 1, day));
  return year === new Date(now).getFullYear() ? text : `${text} ${year}`;
}

/**
 * A set's load as shown on cards: the plain kg for an external load, "BW" for a bodyweight
 * exercise with nothing added and "BW+10" with added load.
 */
export function formatLoad(loadType: LoadType, weightCentikg: number): string {
  if (loadType !== 'bodyweight') return formatKg(weightCentikg);
  return weightCentikg === 0 ? 'BW' : `BW+${formatKg(weightCentikg)}`;
}

export const volumeCopy = {
  session: {
    region: 'Session volume',
    heading: (label: string) => `Volume vs last ${label}`,
    noBaselineHeading: 'Session volume',
    lastTotal: (kg: string) => `/ ${kg} kg`,
    currentKg: (kg: string) => `${kg} kg`,
    toGo: (kg: string) => `${kg} to go`,
    over: (kg: string) => `+${kg}`,
    toGoLabel: (kg: string) => `${kg} kg to go`,
    overLabel: (kg: string, label: string) => `${kg} kg more than last ${label}`,
    noBaseline: (label: string) => `No earlier ${label} session to compare.`,
    noBaselineUnlabeled: 'Add a label from the session menu to compare with an earlier session.',
    bodyweightMissing: 'Bodyweight not set. Bodyweight sets count added load only.',
    error: 'Volume could not be calculated. Reopen the session to retry.',
  },
  card: {
    lastLine: (date: string, n: number) => `Last: ${date} · ${sessionCopy.setCount(n)}`,
    noHistory: 'No earlier sets for this exercise.',
    currentKg: (kg: string) => `${kg} kg`,
    lastTotal: (kg: string) => `/ ${kg} kg`,
    toGo: (kg: string) => `${kg} to go`,
    over: (kg: string) => `+${kg}`,
    toGoLabel: (kg: string) => `${kg} kg to go`,
    overLabel: (kg: string) => `${kg} kg more than last time`,
    e1rmLabel: 'Top set e1RM',
    e1rmLast: (value: string) => `/ ${value} kg`,
    missing: '\u2014',
    summaryUniform: (n: number, reps: number, load: string, rir: string) =>
      `Last: ${n} \u00d7 ${reps} @ ${load} \u00b7 RIR ${rir}`,
    summaryMixed: (n: number, load: string, reps: number, rir: string) =>
      `Last: ${sessionCopy.setCount(n)}, top ${load} \u00d7 ${reps} \u00b7 RIR ${rir}`,
    summaryWarmupOnly: 'Last: warm-up sets only',
    doneOfLast: (done: number, last: number) => `${done}/${last}`,
    doneOfLastLabel: (done: number, last: number) => `${done} of ${last} working sets`,
  },
} as const;

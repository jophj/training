import type { Bodyweight } from '../../db/schema';

// Bodyweight resolution (EXER-04). The bodyweight is one value in Settings, handed to the stats as
// at most one entry (`bodyweightEntries`) that is on or before every session date, so every session
// resolves to it. The date resolution below still reads dates in the session's frozen zone.

const formatters = new Map<string, Intl.DateTimeFormat>();

const DATE_PARTS = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', { timeZone, ...DATE_PARTS });
    } catch {
      // An imported session can carry any string as its time zone; an invalid name throws a
      // RangeError. The device zone keeps the figure computable instead of blanking /session.
      formatter = new Intl.DateTimeFormat('en-GB', DATE_PARTS);
    }
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * The bodyweight setting as zero or one entry. The bodyweight is one value in Settings;
 * `measuredAt` 0 puts that entry on or before every session date, so `bodyweightOnOrBefore`
 * resolves every session to it.
 */
export function bodyweightEntries(weightCentikg: number | null): Bodyweight[] {
  return weightCentikg === null ? [] : [{ id: 'setting', measuredAt: 0, weightCentikg }];
}

/** The calendar date of `ms` in `timeZone` as YYYY-MM-DD, the shape of `sessions.localDate`. */
export function localDateIn(ms: number, timeZone: string): string {
  const parts: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(ms)) {
    parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * The bodyweight a session uses: the latest entry whose date in `timeZone` is on or before
 * `sessionLocalDate` (an entry on the session's own day counts), else the earliest entry (a
 * session older than every entry), else 0 with `known: false` so the UI says "not set" instead of
 * showing a silent zero. YYYY-MM-DD strings compare chronologically.
 */
export function bodyweightOnOrBefore(
  entries: readonly Pick<Bodyweight, 'measuredAt' | 'weightCentikg'>[],
  sessionLocalDate: string,
  timeZone: string,
): { weightCentikg: number; known: boolean; measuredAt: number | null } {
  const sorted = [...entries].sort((a, b) => a.measuredAt - b.measuredAt);
  let chosen = sorted[0];
  if (chosen === undefined) {
    return { weightCentikg: 0, known: false, measuredAt: null };
  }
  for (const entry of sorted) {
    if (localDateIn(entry.measuredAt, timeZone) <= sessionLocalDate) {
      chosen = entry;
    }
  }
  return { weightCentikg: chosen.weightCentikg, known: true, measuredAt: chosen.measuredAt };
}

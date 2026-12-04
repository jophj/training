const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** Absolute local timestamp, for example "4 Dec 2026, 18:42". */
export function formatDateTime(ms: number): string {
  return dateTimeFormat.format(ms).replace(/,?\s+(\d{2}:\d{2})$/, ', $1');
}

/** Absolute local date, for example "4 Dec 2026". */
export function formatDate(ms: number): string {
  return dateFormat.format(ms);
}

const eyebrowFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

/** Weekday, day and month, for example "Friday 4 Dec". Uppercase styling is done in CSS. */
export function formatEyebrowDate(ms: number): string {
  return eyebrowFormat.format(ms).replace(',', '');
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

// The local helpers read local date parts on purpose: a UTC ISO-string conversion would put a
// late-evening session on the next calendar day in time zones ahead of UTC.

/** Local calendar day, for example "2026-12-04". */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localDayNumber(ms: number): number {
  const d = new Date(ms);
  // Local calendar parts re-expressed as a UTC midnight: UTC has no DST, so the difference of two
  // of these is an exact whole number of calendar days, whatever the local offset did in between.
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole local calendar days from `thenMs` to `nowMs`; 0 on the same local day. */
export function localDaysBetween(thenMs: number, nowMs: number): number {
  return Math.round((localDayNumber(nowMs) - localDayNumber(thenMs)) / 86_400_000);
}

/** Local day plus hour and minute, for file names: "2026-12-04-1842". */
export function localStamp(d: Date): string {
  return `${localDay(d)}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Local day plus hour, minute and second, for file names: "2026-12-04-184205". */
export function localStampSeconds(d: Date): string {
  return `${localStamp(d)}${pad(d.getSeconds())}`;
}

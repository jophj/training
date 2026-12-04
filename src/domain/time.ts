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

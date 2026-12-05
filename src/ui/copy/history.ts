import { sessionCopy } from './session';

// History copy: session figures, the Train last-session card and the history list (04-UI-SPEC
// Copywriting Contract, D-28). Neutral and descriptive: no praise, no exclamation marks, no record
// wording. kg only.

/** Meta-line duration: '0 min' to '59 min', then '{h} h {m} min' ('1 h 12 min', '2 h 0 min'). */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Value of the duration cell, whose caption is 'min': '58', then '1 h 12'. */
export function formatStatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}`;
  }
  return `${Math.floor(minutes / 60)} h ${minutes % 60}`;
}

export const historyCopy = {
  stats: {
    volumeCaption: 'kg volume',
    setsCaption: (n: number) => (n === 1 ? 'set' : 'sets'),
    minCaption: 'min',
    volumeLabel: (kg: string) => `Volume ${kg} kg`,
    setsLabel: (n: number) => sessionCopy.setCount(n),
    durationLabel: (duration: string) => `Duration ${duration}`,
  },
  last: {
    heading: (date: string, label: string) => `Last session · ${date} · ${label}`,
    openLabel: (label: string, date: string) => `Open last session, ${label}, ${date}`,
  },
  list: {
    rowFigures: (volumeKgText: string, sets: number, minutes: number) =>
      `${volumeKgText} kg · ${sessionCopy.setCount(sets)} · ${formatDuration(minutes)}`,
    showMore: 'Show more sessions',
    emptyHeading: 'No finished sessions.',
    emptyBody: 'Sessions appear here after Finish session.',
    error: 'History could not be loaded. Restart the app to retry.',
  },
} as const;

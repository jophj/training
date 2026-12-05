// Exercise history page copy (05-UI-SPEC, Exercise history page). Neutral and descriptive: no
// praise, no record or personal-best wording. kg only; RIR only.

import { plural } from './stats';

export const exerciseHistoryCopy = {
  back: 'Back',
  meta: (equipmentText: string, groupText: string) => `${equipmentText} · ${groupText}`,
  bodyweightSuffix: ' · Bodyweight',
  e1rm: {
    title: 'Estimated 1RM',
    caption: 'Epley, RIR-adjusted · kg',
    latest: (dateText: string) => `Latest · ${dateText}`,
    since: (dateText: string) => ` since ${dateText}`,
    oneSession: '1 session',
    info: 'Estimated from reps + RIR (Epley). Warm-ups and sets above 10 effective reps are left out.',
    chartName: (n: number, firstText: string, lastText: string, latestText: string) =>
      `e1RM per session, ${plural(n, 'session')} ${n === 1 ? `on ${firstText}` : `from ${firstText} to ${lastText}`}, latest ${latestText} kg.`,
    tableCaption: 'e1RM by session',
    tableDate: 'Date',
    tableKg: 'kg',
    empty: 'No sets within 10 effective reps.',
  },
  best: {
    title: 'Best sets',
    bestE1rm: 'Best e1RM',
    heaviest: 'Heaviest set',
    bestVolume: 'Best session volume',
    kg: (valueText: string) => `${valueText} kg`,
    detail: (setText: string, dateText: string) => `${setText} · ${dateText}`,
  },
  sessions: {
    heading: 'Sessions',
    count: (n: number) => plural(n, 'session'),
    open: (dateText: string, label: string) => `Open session ${dateText}, ${label}`,
    volume: (kgText: string) => `${kgText} kg`,
  },
  empty: 'No finished sessions with this exercise.',
  notFound: 'This exercise no longer exists.',
  backToStats: 'Back to Stats',
  error: 'Exercise history could not be loaded. Restart the app to retry.',
} as const;

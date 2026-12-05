// Stats copy catalog (05-UI-SPEC Copywriting Contract, D-25). Neutral and technical: no praise,
// records, streaks or invitations to train more. A new best is just the latest number; meeting
// the weekly target only changes `2 of 3` to `3 of 3`. Positional primitive arguments only.
// Characters used: · × — − (U+2212) ≤. kg only. The caption buttons' threshold text and the
// settings sheets' accessible names live in the settings copy, not here.

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * A week or axis date as "14 Sept" (en-GB short month), with the year appended when it is not
 * `currentYear`: "8 Dec 2025". `ymd` is formatted as UTC parts so the device zone never shifts
 * the day.
 */
export function formatWeekDay(ymd: string, currentYear: number): string {
  const [year, month, day] = ymd.split('-').map(Number);
  if (year === undefined || month === undefined || day === undefined) return ymd;
  const text = dayFormat.format(Date.UTC(year, month - 1, day));
  return year === currentYear ? text : `${text} ${year}`;
}

/** A set as "82.5 × 8 · RIR 1" from its load text ("82.5", "BW+10"), reps and RIR text. */
export function formatSetText(loadText: string, reps: number, rirText: string): string {
  return `${loadText} × ${reps} · RIR ${rirText}`;
}

/** A count with its unit, singular at exactly 1: "1 session", "0 sessions", "3 sessions". */
export function plural(n: number, unit: string): string {
  return n === 1 ? `1 ${unit}` : `${n} ${unit}s`;
}

function sessionCount(n: number): string {
  return plural(n, 'session');
}

export const statsCopy = {
  range: {
    group: 'Range',
    short: { '4w': '4w', '12w': '12w', '6m': '6m', '1y': '1y' },
    long: {
      '4w': 'Last 4 weeks',
      '12w': 'Last 12 weeks',
      '6m': 'Last 6 months',
      '1y': 'Last year',
    },
    // Mid-sentence form: "...than the last 12 weeks average".
    inline: {
      '4w': 'last 4 weeks',
      '12w': 'last 12 weeks',
      '6m': 'last 6 months',
      '1y': 'last year',
    },
    // For "against the previous {span}".
    span: { '4w': '4 weeks', '12w': '12 weeks', '6m': '6 months', '1y': 'year' },
  },
  error: 'Stats could not be calculated. Restart the app to retry.',
  noSessionsInRange: 'No sessions in this range.',
  noCompleteWeek: 'No complete week in this range.',
  dash: '—',
  weeklyVolume: {
    title: 'Weekly volume',
    caption: 'kg',
    thisWeekSoFar: 'This week so far',
    vsAvg: (rangeShort: string) => ` vs ${rangeShort} avg`,
    changeMore: (n: number, rangeInline: string) => `${n}% more than the ${rangeInline} average`,
    changeLess: (n: number, rangeInline: string) => `${n}% less than the ${rangeInline} average`,
    changeSame: (rangeInline: string) => `Same as the ${rangeInline} average`,
    changeNone: 'No complete week to compare',
    readoutAvg: (n: number, kgText: string) =>
      `Avg of ${plural(n, 'complete week')} · ${kgText} kg`,
    readoutWeek: (dateText: string, kgText: string) => `Week of ${dateText} · ${kgText} kg`,
    readoutThisWeek: (kgText: string) => `This week so far · ${kgText} kg`,
    axisThisWeek: 'this week',
    selectWeek: 'Select week',
    chartName: (rangeLong: string, n: number, dateText: string, kgText: string) =>
      `Weekly volume, ${rangeLong}: ${plural(n, 'week')} from the week of ${dateText} to this week. This week so far ${kgText} kg.`,
    tableCaption: 'Weekly volume by week',
    tableWeek: 'Week of',
    tableKg: 'kg',
  },
  e1rm: {
    title: 'Estimated 1RM',
    caption: 'Epley, RIR-adjusted · kg',
    best: (setText: string) => `best: ${setText}`,
    openHistory: (name: string) => `Open ${name} history`,
    showAll: (n: number) => `Show all (${n})`,
    showFirst: 'Show first 5',
    empty: 'No sets within 10 effective reps in this range.',
    sparklineName: (name: string, n: number, firstText: string, latestText: string) =>
      `${name} e1RM trend: ${sessionCount(n)}, ${firstText} to ${latestText} kg.`,
  },
  muscle: {
    title: 'Per muscle group, per week',
    hardSets: 'Hard sets',
    volume: 'Volume',
    segmentGroup: 'Muscle group figure',
    avg: (rangeShort: string) => `avg ${rangeShort}`,
    kgCaption: 'kg',
    rowHard: (group: string, valueText: string, deltaText: string, span: string) =>
      `${group}: ${valueText} hard sets per week${deltaText === '' ? '' : `, ${deltaText} against the previous ${span}`}`,
    rowVolume: (group: string, kgText: string, deltaText: string, span: string) =>
      `${group}: ${kgText} kg per week${deltaText === '' ? '' : `, ${deltaText} against the previous ${span}`}`,
  },
  avgRir: {
    title: 'Average RIR per session',
    empty: 'No working sets with RIR in this range.',
    sessions: sessionCount,
    compare: (rangeShort: string, wasText: string) =>
      `avg ${rangeShort} · was ${wasText} the ${rangeShort} before`,
    avgOnly: (rangeShort: string) => `avg ${rangeShort}`,
    axisTop: '3+',
    axisMid: '1.5',
    axisBottom: '0',
    today: 'today',
    chartName: (n: number, dateText: string, latestText: string) =>
      `Average RIR per session, ${plural(n, 'session')} from ${dateText} to today, latest ${latestText}.`,
    clipped: (listText: string) => ` Above 3: ${listText}`,
    clippedItem: (dateText: string, valueText: string) => `${dateText} ${valueText}`,
    tableCaption: 'Average RIR by session',
    tableDate: 'Date',
    tableRir: 'RIR',
  },
  attendance: {
    title: 'Attendance',
    perWeekCaption: 'sessions / week',
    atTargetCaption: 'weeks at target',
    gapCaption: 'longest gap',
    perWeekName: (v: string) => `${v} ${v === '1' ? 'session' : 'sessions'} per week`,
    atTargetOf: (n: number) => ` of ${n}`,
    atTargetName: (k: number, n: number) => `${k} of ${n} weeks at target`,
    gapValue: (n: number) => `${n} d`,
    gapName: (n: number) => `Longest gap ${plural(n, 'day')}`,
    calendarLabel: 'Training days · last 12 weeks',
    weekdayLetters: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    weekdayNames: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    legendTrained: 'Trained',
    legendRest: 'Rest',
    targetButton: (n: number) => `Target: ${n} / week`,
    thisWeek: 'This week',
    thisWeekValue: (n: number, target: number) => `${n} of ${target}`,
    calendarName: (d: number) => `Training days, last 12 weeks: ${plural(d, 'day')} trained.`,
    tableCaption: 'Training days by week',
    tableWeek: 'Week of',
    tableDays: 'Days trained',
    tableSessions: 'Sessions',
  },
} as const;

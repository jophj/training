import { describe, expect, it } from 'vitest';
import type { Session } from '../../db/schema';
import { type Attendance, attendance } from './attendance';
import { prepareStats, type StatsInput } from './statsBase';
import type { RangeId, YMD } from './weeks';

const TODAY = '2026-12-09';

function session(id: string, localDate: YMD, status: Session['status'] = 'finished'): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt: 0,
    endedAt: status === 'finished' ? 1 : null,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

/** Sessions on the given dates (ids s0, s1, ...); an optional newest-before-the-window date. */
function figures(
  dates: YMD[],
  options: {
    target?: number;
    today?: YMD;
    range?: RangeId;
    active?: YMD[];
    lastFinishedBefore?: YMD | null;
    from?: YMD;
  } = {},
): Attendance {
  const finished = dates.map((date, index) => session(`s${index}`, date));
  const active = (options.active ?? []).map((date, index) => session(`a${index}`, date, 'active'));
  const sorted = [...dates].sort();
  const input: StatsInput = {
    from: options.from ?? '2000-01-01',
    sessions: [...finished, ...active],
    sets: [],
    exercises: [],
    bodyweights: [],
    firstFinishedDate: sorted[0] ?? null,
    latestFinishedDate: sorted[sorted.length - 1] ?? null,
    lastFinishedBefore: options.lastFinishedBefore ?? null,
  };
  const base = prepareStats(input, options.today ?? TODAY, options.range ?? '12w');
  return attendance(base, options.target ?? 3);
}

function cell(result: Attendance, date: YMD) {
  for (const week of result.calendar) {
    const day = week.days.find((entry) => entry.date === date);
    if (day !== undefined) return day;
  }
  return undefined;
}

describe('attendance sessions per week', () => {
  it('averages 3 sessions over 2 complete weeks to 1.5', () => {
    const result = figures(['2026-11-23', '2026-11-25', '2026-11-30']);
    expect(result.perWeekTenths).toBe(15);
  });

  it('counts two sessions on one day as 2', () => {
    const result = figures(['2026-11-23', '2026-11-23', '2026-11-30']);
    expect(result.perWeekTenths).toBe(15);
  });

  it('is null with no complete week', () => {
    const result = figures(['2026-12-07']);
    expect(result.perWeekTenths).toBeNull();
    expect(result.atTarget).toBeNull();
  });

  it('never counts an active session', () => {
    const result = figures(['2026-11-23', '2026-11-30'], { active: ['2026-11-24', '2026-12-08'] });
    expect(result.perWeekTenths).toBe(10);
    expect(result.thisWeekCount).toBe(0);
    expect(cell(result, '2026-12-08')?.state).toBe('rest');
  });
});

describe('attendance weeks at target', () => {
  // Complete weeks 23 Nov (2 sessions), 30 Nov (1) and 16 Nov (3): counts 3, 2, 1 by week.
  const dates = [
    '2026-11-16',
    '2026-11-17',
    '2026-11-18',
    '2026-11-23',
    '2026-11-24',
    '2026-11-30',
  ];

  it('counts a week with exactly the target as at target', () => {
    expect(figures(dates, { target: 2 }).atTarget).toEqual({ k: 2, n: 3 });
  });

  it('counts only the weeks that reach a higher target', () => {
    expect(figures(dates, { target: 3 }).atTarget).toEqual({ k: 1, n: 3 });
  });

  it('counts a week with two sessions on one day as 2', () => {
    const result = figures(['2026-11-23', '2026-11-23', '2026-11-30', '2026-11-30'], { target: 2 });
    expect(result.atTarget).toEqual({ k: 2, n: 2 });
  });

  it('judges only complete weeks, never the current one', () => {
    const result = figures(['2026-11-30', '2026-12-07', '2026-12-08', '2026-12-09'], { target: 2 });
    expect(result.atTarget).toEqual({ k: 0, n: 1 });
    expect(result.thisWeekCount).toBe(3);
  });
});

describe('attendance longest gap', () => {
  it('measures the days strictly between training dates and includes the open gap', () => {
    // 7 Dec to 10 Dec leaves 2 days; 10 Dec to today 12 Dec leaves 1.
    const result = figures(['2026-12-07', '2026-12-10'], { today: '2026-12-12' });
    expect(result.longestGap).toBe(2);
  });

  it('reads consecutive days as a 0 day gap', () => {
    const result = figures(['2026-12-07', '2026-12-08', '2026-12-09']);
    expect(result.longestGap).toBe(0);
  });

  it('counts the open gap when it is the longest', () => {
    const result = figures(['2026-12-01', '2026-12-02'], { today: '2026-12-09' });
    expect(result.longestGap).toBe(6);
  });

  it('is 0 for an open gap of nothing when the last training is today', () => {
    expect(figures(['2026-12-09']).longestGap).toBe(0);
  });

  it('starts at the last training date before the range', () => {
    // The 4w range starts on 16 Nov; the session on 12 Nov is before it.
    const result = figures(['2026-11-12', '2026-11-30'], {
      range: '4w',
      today: TODAY,
      from: '2026-11-16',
      lastFinishedBefore: '2026-11-12',
    });
    expect(result.longestGap).toBe(17);
  });

  it('reads the gap before the range from the sessions when they are loaded', () => {
    const result = figures(['2026-11-12', '2026-11-30'], { range: '4w' });
    expect(result.longestGap).toBe(17);
  });

  it('is null when no session was ever finished', () => {
    const result = figures([]);
    expect(result.longestGap).toBeNull();
    expect(result.perWeekTenths).toBeNull();
    expect(result.atTarget).toBeNull();
    expect(result.thisWeekCount).toBe(0);
    expect(result.trainedDays).toBe(0);
  });
});

describe('attendance this week and calendar', () => {
  it('counts the finished sessions of this week, never the active one', () => {
    const result = figures(['2026-12-07', '2026-12-08'], { active: ['2026-12-09'] });
    expect(result.thisWeekCount).toBe(2);
  });

  it('lays out the 12 weeks ending with the current week, Monday first, oldest first', () => {
    const result = figures(['2026-12-07']);
    expect(result.calendar).toHaveLength(12);
    expect(result.calendar[0]?.week).toBe('2026-09-21');
    expect(result.calendar[11]?.week).toBe('2026-12-07');
    for (const week of result.calendar) {
      expect(week.days).toHaveLength(7);
      expect(week.days[0]?.date).toBe(week.week);
    }
  });

  it('fills a day with a session once and counts both sessions in the week', () => {
    const result = figures(['2026-12-07', '2026-12-07', '2026-12-08']);
    const week = result.calendar[11];
    expect(week?.sessionCount).toBe(3);
    expect(week?.days.filter((day) => day.state === 'trained').map((day) => day.date)).toEqual([
      '2026-12-07',
      '2026-12-08',
    ]);
    expect(result.trainedDays).toBe(2);
  });

  it('marks days after today as future, earlier days as rest and today once', () => {
    const result = figures(['2026-12-07']);
    const week = result.calendar[11];
    expect(week?.days.map((day) => day.state)).toEqual([
      'trained',
      'rest',
      'rest',
      'future',
      'future',
      'future',
      'future',
    ]);
    expect(result.calendar.flatMap((entry) => entry.days).filter((day) => day.today)).toEqual([
      { date: TODAY, state: 'rest', today: true },
    ]);
  });

  it('marks days before the first session as rest', () => {
    const result = figures(['2026-12-07']);
    expect(cell(result, '2026-09-21')?.state).toBe('rest');
  });

  it('covers the 12 weeks whatever the range', () => {
    const result = figures(['2026-10-05', '2026-12-07'], { range: '4w' });
    expect(result.calendar).toHaveLength(12);
    expect(cell(result, '2026-10-05')?.state).toBe('trained');
    expect(result.trainedDays).toBe(2);
  });
});

describe('attendance with a session dated after today', () => {
  it('counts it in this week and fills today, never a future cell', () => {
    // Device today is 9 Dec; the latest session says 20 Dec, so the display today is 11 Dec.
    const result = figures(['2026-12-08', '2026-12-20']);
    expect(result.thisWeekCount).toBe(2);
    expect(result.calendar).toHaveLength(12);
    expect(result.calendar[11]?.week).toBe('2026-12-07');
    expect(result.calendar[11]?.sessionCount).toBe(2);
    expect(cell(result, '2026-12-11')).toEqual({
      date: '2026-12-11',
      state: 'trained',
      today: true,
    });
    expect(cell(result, '2026-12-12')?.state).toBe('future');
    expect(cell(result, '2026-12-13')?.state).toBe('future');
    expect(result.trainedDays).toBe(2);
    // 8 Dec to 11 Dec leaves 2 days; the open gap is 0 because it trained "today".
    expect(result.longestGap).toBe(2);
  });

  it('leaves the weeks at target as the complete weeks decide them', () => {
    const without = figures(['2026-11-30', '2026-12-08'], { target: 1 });
    const withFuture = figures(['2026-11-30', '2026-12-08', '2026-12-20'], { target: 1 });
    expect(withFuture.atTarget).toEqual(without.atTarget);
    expect(withFuture.thisWeekCount).toBe(without.thisWeekCount + 1);
  });

  it('counts a session dated in the next week toward this week and never adds a row', () => {
    // Device today Saturday 12 Dec; the display today is Sunday 13 Dec; the session is Monday 14 Dec.
    const result = figures(['2026-12-14'], { today: '2026-12-12', target: 1 });
    expect(result.thisWeekCount).toBe(1);
    expect(cell(result, '2026-12-13')?.state).toBe('trained');
    expect(cell(result, '2026-12-14')).toBeUndefined();
    expect(result.calendar).toHaveLength(12);
    expect(result.calendar[11]?.week).toBe('2026-12-07');
    expect(result.trainedDays).toBe(1);
    expect(result.longestGap).toBe(0);
  });
});

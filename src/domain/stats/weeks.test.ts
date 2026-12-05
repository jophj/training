import { describe, expect, it } from 'vitest';
import type { Session } from '../../db/schema';
import { prepareStats, type StatsInput } from './statsBase';
import {
  addDays,
  addWeeks,
  dayNumber,
  denseWeeks,
  gapDays,
  isoWeek,
  isValidYmd,
  loadWindowStart,
  RANGE_IDS,
  type RangeId,
  resolveRange,
  statsToday,
  weekStart,
  type YMD,
} from './weeks';

// The calendar matrix (05-04): DST weeks, ISO week 53, a session that crosses midnight, the range
// clip, the previous window and the display-today clamp. The verify command runs this file under
// three time zones; every function here works on calendar dates, so each zone gives one answer.

function everyDay(from: YMD, to: YMD): YMD[] {
  const days: YMD[] = [];
  for (let n = dayNumber(from); n <= dayNumber(to); n += 1)
    days.push(addDays(from, n - dayNumber(from)));
  return days;
}

describe('weekStart', () => {
  it.each([
    ['2026-12-09', '2026-12-07'],
    ['2026-12-06', '2026-11-30'],
    ['2026-12-07', '2026-12-07'],
    ['2027-01-03', '2026-12-28'],
    ['2026-03-29', '2026-03-23'],
    ['2026-10-25', '2026-10-19'],
    ['2027-03-28', '2027-03-22'],
    ['1970-01-01', '1969-12-29'],
  ])('weekStart(%s) is %s', (day, expected) => {
    expect(weekStart(day)).toBe(expected);
  });

  it('is always a Monday within 0..6 days before the date and keeps the ISO week', () => {
    for (const day of everyDay('2026-01-01', '2027-12-31')) {
      const monday = weekStart(day);
      expect((dayNumber(monday) + 3) % 7).toBe(0);
      const back = dayNumber(day) - dayNumber(monday);
      expect(back).toBeGreaterThanOrEqual(0);
      expect(back).toBeLessThanOrEqual(6);
      expect(isoWeek(monday)).toEqual(isoWeek(day));
    }
  });
});

describe('isoWeek', () => {
  it.each([
    ['2026-12-28', 2026, 53],
    ['2027-01-01', 2026, 53],
    ['2027-01-03', 2026, 53],
    ['2027-01-04', 2027, 1],
    ['2026-01-01', 2026, 1],
    ['2025-12-29', 2026, 1],
  ])('isoWeek(%s) is %i-W%i', (day, year, week) => {
    expect(isoWeek(day)).toEqual({ year, week });
  });
});

describe('addDays and addWeeks across DST', () => {
  it('steps whole calendar days over the spring and autumn changes', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  });

  it('steps weeks over a DST change', () => {
    expect(addWeeks('2026-03-23', 1)).toBe('2026-03-30');
    expect(addWeeks('2026-10-19', 1)).toBe('2026-10-26');
    expect(addWeeks('2026-03-30', -1)).toBe('2026-03-23');
  });
});

describe('denseWeeks', () => {
  it('lists every Monday from the first to the last, oldest first, over DST', () => {
    const weeks = denseWeeks('2026-10-12', '2026-11-02');
    expect(weeks).toEqual(['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02']);
    for (const week of weeks) expect((dayNumber(week) + 3) % 7).toBe(0);
  });

  it('is empty when the first week is after the last', () => {
    expect(denseWeeks('2026-12-14', '2026-12-07')).toEqual([]);
  });
});

describe('gapDays', () => {
  it('counts the days strictly between two dates', () => {
    expect(gapDays('2026-12-07', '2026-12-10')).toBe(2);
  });

  it('is 0 for consecutive days and for the same day', () => {
    expect(gapDays('2026-12-07', '2026-12-08')).toBe(0);
    expect(gapDays('2026-12-07', '2026-12-07')).toBe(0);
  });
});

describe('isValidYmd', () => {
  it('rejects text that is not a real calendar date', () => {
    for (const value of ['2026-02-30', '2026-13-01', '26-12-01', '', 42, null, undefined]) {
      expect(isValidYmd(value)).toBe(false);
    }
  });

  it('accepts a leap day', () => {
    expect(isValidYmd('2028-02-29')).toBe(true);
    expect(isValidYmd('2027-02-29')).toBe(false);
  });
});

describe('resolveRange', () => {
  it('gives 4 weeks, 3 complete weeks and the 4 weeks before for 4w', () => {
    const range = resolveRange('4w', '2026-12-07', '2026-06-01');
    expect(range.weeks).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']);
    expect(range.completeWeeks).toHaveLength(3);
    expect(range.previousWeeks).toEqual(['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']);
  });

  it('clips the previous window to the first session week', () => {
    const range = resolveRange('4w', '2026-12-07', '2026-10-26');
    expect(range.previousWeeks).toEqual(['2026-10-26', '2026-11-02', '2026-11-09']);
  });

  it('clips the range to the first session week and has no previous window then', () => {
    const range = resolveRange('12w', '2026-12-07', '2026-11-23');
    expect(range.weeks).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    expect(range.previousWeeks).toBeNull();
  });

  it('has no weeks and no previous window without a first session', () => {
    const range = resolveRange('12w', '2026-12-07', null);
    expect(range.weeks).toEqual([]);
    expect(range.completeWeeks).toEqual([]);
    expect(range.previousWeeks).toBeNull();
  });

  it('has exactly 52 weeks for 1y across ISO week 53, the week of 2026-12-28 once', () => {
    const range = resolveRange('1y', '2027-01-04', '2020-01-06');
    expect(range.weeks).toHaveLength(52);
    expect(range.weeks.filter((week) => week === '2026-12-28')).toHaveLength(1);
    expect(range.weeks[range.weeks.length - 1]).toBe('2027-01-04');
    expect(new Set(range.weeks).size).toBe(52);
  });

  it('has exactly the number of weeks of the range when the history is older', () => {
    const expected: Record<RangeId, number> = { '4w': 4, '12w': 12, '6m': 26, '1y': 52 };
    for (const id of RANGE_IDS) {
      expect(resolveRange(id, '2026-12-07', '2019-01-07').weeks).toHaveLength(expected[id]);
    }
  });

  it('keeps every week list ascending over the DST weeks', () => {
    for (const id of RANGE_IDS) {
      const { weeks } = resolveRange(id, '2027-03-29', '2024-01-01');
      expect([...weeks].sort()).toEqual(weeks);
    }
  });
});

describe('statsToday', () => {
  it.each([
    ['2026-12-09', null, '2026-12-09'],
    ['2026-12-09', '2026-12-10', '2026-12-10'],
    ['2026-12-09', '2026-12-20', '2026-12-11'],
    ['2026-12-09', '2026-12-01', '2026-12-09'],
    ['2026-12-12', '2026-12-14', '2026-12-13'],
    ['2026-12-13', '2026-12-20', '2026-12-13'],
  ])('statsToday(%s, %s) is %s', (device, latest, expected) => {
    expect(statsToday(device, latest)).toBe(expected);
  });

  it('never leaves the device week, whatever the latest finished date', () => {
    for (const day of everyDay('2026-01-01', '2027-12-31')) {
      const today = statsToday(day, addDays(day, 5));
      expect(weekStart(today)).toBe(weekStart(day));
      expect(today >= day).toBe(true);
    }
  });
});

describe('loadWindowStart', () => {
  it('reaches back 11 weeks for 4w (the 12-week attendance calendar is the floor)', () => {
    expect(loadWindowStart('2026-12-07', '4w')).toBe(addWeeks('2026-12-07', -11));
    expect(loadWindowStart('2026-12-07', '4w')).toBe('2026-09-21');
  });

  it('reaches back 103 weeks for 1y', () => {
    expect(loadWindowStart('2026-12-07', '1y')).toBe(addWeeks('2026-12-07', -103));
  });
});

function finishedSession(id: string, localDate: string, startedAt: number): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 3_600_000,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function inputFor(sessions: Session[]): StatsInput {
  const dates = sessions.map((session) => session.localDate).sort();
  return {
    from: '2000-01-01',
    sessions,
    sets: [],
    exercises: [],
    bodyweights: [],
    firstFinishedDate: dates[0] ?? null,
    latestFinishedDate: dates[dates.length - 1] ?? null,
    lastFinishedBefore: null,
  };
}

describe('prepareStats weeks', () => {
  it('puts a Sunday 23:50 session whose sets run past midnight in the week of its frozen localDate', () => {
    // Started Sunday 2026-12-06 at 23:50 local; its sets were logged on Monday. The frozen
    // localDate, not the set times, decides the week.
    const startedAt = new Date(2026, 11, 6, 23, 50).getTime();
    const base = prepareStats(
      inputFor([finishedSession('late', '2026-12-06', startedAt)]),
      '2026-12-09',
      '12w',
    );
    expect(base.sessions).toHaveLength(1);
    expect(base.sessions[0]?.week).toBe('2026-11-30');
    expect(base.sessions[0]?.date).toBe('2026-12-06');
  });

  it('never shows a week after the current week for a future-dated session, in any range', () => {
    const startedAt = new Date(2026, 11, 20, 18, 0).getTime();
    const future = finishedSession('future', '2026-12-20', startedAt);
    const older = finishedSession('older', '2026-11-02', startedAt - 48 * 86_400_000);
    for (const id of RANGE_IDS) {
      const base = prepareStats(inputFor([older, future]), '2026-12-09', id);
      expect(base.range.weeks[base.range.weeks.length - 1]).toBe('2026-12-07');
      const facts = base.sessions.find((entry) => entry.session.id === 'future');
      expect(facts?.week).toBe('2026-12-07');
    }
  });

  it('starts the range at the current week when the future-dated session is the only one', () => {
    const future = finishedSession('future', '2026-12-20', new Date(2026, 11, 20, 18).getTime());
    for (const id of RANGE_IDS) {
      const base = prepareStats(inputFor([future]), '2026-12-09', id);
      expect(base.range.weeks).toEqual(['2026-12-07']);
    }
  });
});

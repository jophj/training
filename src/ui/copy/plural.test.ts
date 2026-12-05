import { describe, expect, it } from 'vitest';
import { exerciseHistoryCopy } from './exerciseHistory';
import { plural, statsCopy } from './stats';

describe('plural', () => {
  it('is singular only at exactly 1', () => {
    expect(plural(0, 'day')).toBe('0 days');
    expect(plural(1, 'day')).toBe('1 day');
    expect(plural(2, 'day')).toBe('2 days');
  });
});

describe('count phrases in accessible names', () => {
  it('reads one session in the exercise e1RM chart name', () => {
    const name = exerciseHistoryCopy.e1rm.chartName(1, '3 Dec', '3 Dec', '82.5');
    expect(name).toBe('e1RM per session, 1 session on 3 Dec, latest 82.5 kg.');
  });

  it('keeps the range wording from two sessions on', () => {
    const name = exerciseHistoryCopy.e1rm.chartName(2, '30 Nov', '3 Dec', '82.5');
    expect(name).toBe('e1RM per session, 2 sessions from 30 Nov to 3 Dec, latest 82.5 kg.');
  });

  it('reads one session in the average RIR chart name', () => {
    expect(statsCopy.avgRir.chartName(1, '3 Dec', '1.0')).toBe(
      'Average RIR per session, 1 session from 3 Dec to today, latest 1.0.',
    );
  });

  it('reads one week in the weekly volume chart name', () => {
    expect(statsCopy.weeklyVolume.chartName('Last 4 weeks', 1, '30 Nov', '1,280')).toBe(
      'Weekly volume, Last 4 weeks: 1 week from the week of 30 Nov to this week. This week so far 1,280 kg.',
    );
  });

  it('reads one day in the longest gap and the trained days names', () => {
    expect(statsCopy.attendance.gapName(1)).toBe('Longest gap 1 day');
    expect(statsCopy.attendance.gapName(4)).toBe('Longest gap 4 days');
    expect(statsCopy.attendance.calendarName(1)).toBe(
      'Training days, last 12 weeks: 1 day trained.',
    );
    expect(statsCopy.attendance.calendarName(9)).toBe(
      'Training days, last 12 weeks: 9 days trained.',
    );
  });
});

describe('sessions per week name', () => {
  it('is singular only for a whole 1; decimals keep the plural', () => {
    expect(statsCopy.attendance.perWeekName('1')).toBe('1 session per week');
    expect(statsCopy.attendance.perWeekName('1.0')).toBe('1.0 sessions per week');
    expect(statsCopy.attendance.perWeekName('2.3')).toBe('2.3 sessions per week');
  });
});

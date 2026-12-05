import type { StatsBase } from './statsBase';
import type { YMD } from './weeks';

// STAT-07 / STAT-08: attendance against the weekly session target (D-10, D-11, D-34).

export type CalendarDay = { date: YMD; state: 'trained' | 'rest' | 'future'; today: boolean };

export type CalendarWeek = { week: YMD; days: CalendarDay[]; sessionCount: number };

export type Attendance = {
  perWeekTenths: number | null;
  atTarget: { k: number; n: number } | null;
  longestGap: number | null;
  thisWeekCount: number;
  calendar: CalendarWeek[];
  trainedDays: number;
};

export function attendance(_base: StatsBase, _target: number): Attendance {
  return {
    perWeekTenths: null,
    atTarget: null,
    longestGap: null,
    thisWeekCount: 0,
    calendar: [],
    trainedDays: 0,
  };
}

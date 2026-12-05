import type { Session } from '../../db/schema';
import type { StatsBase } from './statsBase';

// STAT-06 fold (placeholder until the RED commit of 05-08 task 2 is turned green).

export type AvgRirPoint = { session: Session; day: number; tenths: number };

export type AvgRir = {
  points: AvgRirPoint[];
  headlineTenths: number | null;
  previousTenths: number | null;
};

export function avgRir(_base: StatsBase): AvgRir {
  return { points: [], headlineTenths: null, previousTenths: null };
}

import type { LoadType } from '../../db/schema';
import type { Equipment } from './types';

// RED stub: signatures only, no behaviour yet.
export const DEFAULT_KG_BY_EQUIPMENT = {} as Record<Equipment, number>;

export function defaultLoad(_exercise: { equipment: string | null; loadType: LoadType }): {
  weightCentikg: number;
  reps: 8;
  rirHalves: 4;
} {
  return { weightCentikg: -1, reps: 8, rirHalves: 4 };
}

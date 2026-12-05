import type { LoadType } from '../../db/schema';
import type { Equipment } from './types';

/**
 * The weight (kg) the wheel opens on for an exercise with no history, by dataset equipment value
 * (D-03). One row per upstream value, so a new value in the dataset fails the test loudly.
 */
export const DEFAULT_KG_BY_EQUIPMENT: Record<Equipment, number> = {
  barbell: 20,
  dumbbell: 10,
  kettlebells: 10,
  cable: 20,
  machine: 20,
  'e-z curl bar': 20,
  bands: 0,
  'medicine ball': 5,
  'exercise ball': 0,
  other: 0,
  'body only': 0,
};

const DEFAULT_REPS = 8;
// RIR 2, stored as half-steps.
const DEFAULT_RIR_HALVES = 4;

function isKnownEquipment(value: string): value is Equipment {
  return Object.hasOwn(DEFAULT_KG_BY_EQUIPMENT, value);
}

/**
 * The first-ever values for an exercise. A bodyweight load type adds no load whatever the
 * equipment; missing or unknown equipment makes no assumption (0 kg).
 */
export function defaultLoad(exercise: { equipment: string | null; loadType: LoadType }): {
  weightCentikg: number;
  reps: 8;
  rirHalves: 4;
} {
  const kg =
    exercise.loadType === 'bodyweight' ||
    exercise.equipment === null ||
    !isKnownEquipment(exercise.equipment)
      ? 0
      : DEFAULT_KG_BY_EQUIPMENT[exercise.equipment];
  return { weightCentikg: kg * 100, reps: DEFAULT_REPS, rirHalves: DEFAULT_RIR_HALVES };
}

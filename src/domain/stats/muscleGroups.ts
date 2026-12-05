import type { Muscle } from '../exercises/types';

// The 17 dataset muscles shown as 10 display groups (05-CONTEXT D-07). One table, so regrouping
// later is a one-place change; the Record type makes it exhaustive over the dataset vocabulary.

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'
  | 'other';

export const MUSCLE_GROUP: Record<Muscle, Exclude<MuscleGroup, 'other'>> = {
  chest: 'chest',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'back',
  traps: 'back',
  shoulders: 'shoulders',
  neck: 'shoulders',
  biceps: 'biceps',
  forearms: 'biceps',
  triceps: 'triceps',
  quadriceps: 'quads',
  adductors: 'quads',
  hamstrings: 'hamstrings',
  glutes: 'glutes',
  abductors: 'glutes',
  calves: 'calves',
  abdominals: 'core',
};

/** The ten groups in display order; 'other' is never listed. */
export const GROUP_ORDER: readonly Exclude<MuscleGroup, 'other'>[] = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
];

/**
 * The display group of a stored primary muscle. Anything that is not one of the 17 dataset values
 * (an imported or hand-edited row, a wrong case) is 'other'. The own-property check keeps
 * 'constructor' and '__proto__' from matching inherited members.
 */
export function groupOf(primaryMuscle: unknown): MuscleGroup {
  if (typeof primaryMuscle !== 'string') return 'other';
  if (!Object.hasOwn(MUSCLE_GROUP, primaryMuscle)) return 'other';
  return MUSCLE_GROUP[primaryMuscle as Muscle];
}

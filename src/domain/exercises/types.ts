// Vocabulary of the bundled exercise catalogue (free-exercise-db). Values are the raw upstream
// strings; display grouping is a later concern. The generator in scripts/ validates against these.

export const EQUIPMENT_VALUES = [
  'barbell',
  'dumbbell',
  'other',
  'body only',
  'cable',
  'machine',
  'kettlebells',
  'bands',
  'medicine ball',
  'e-z curl bar',
  'exercise ball',
] as const;

export type Equipment = (typeof EQUIPMENT_VALUES)[number];

export const MUSCLE_VALUES = [
  'quadriceps',
  'shoulders',
  'abdominals',
  'chest',
  'triceps',
  'hamstrings',
  'biceps',
  'lats',
  'middle back',
  'forearms',
  'lower back',
  'glutes',
  'calves',
  'traps',
  'adductors',
  'neck',
  'abductors',
] as const;

export type Muscle = (typeof MUSCLE_VALUES)[number];

/** One catalogue row as generated from upstream. `boost` is 1 unless an override raises it. */
export type BundledExercise = {
  id: string;
  name: string;
  equipment: Equipment | null;
  primaryMuscle: Muscle;
  category: string;
  aliases: readonly string[];
  boost: number;
};

// Exercise search and Create-exercise copy (02-UI-SPEC Copywriting Contract). Stored equipment and
// muscle values are the raw dataset strings; these are only their display labels.
import type { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../../domain/exercises/types';

type Equipment = (typeof EQUIPMENT_VALUES)[number];
type Muscle = (typeof MUSCLE_VALUES)[number];

const equipmentLabels: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  kettlebells: 'Kettlebell',
  bands: 'Bands',
  'e-z curl bar': 'EZ bar',
  'medicine ball': 'Medicine ball',
  'exercise ball': 'Exercise ball',
  'body only': 'Bodyweight',
  other: 'Other',
};

const muscleLabels: Record<Muscle, string> = {
  quadriceps: 'Quadriceps',
  shoulders: 'Shoulders',
  abdominals: 'Abdominals',
  chest: 'Chest',
  triceps: 'Triceps',
  hamstrings: 'Hamstrings',
  biceps: 'Biceps',
  lats: 'Lats',
  'middle back': 'Middle back',
  forearms: 'Forearms',
  'lower back': 'Lower back',
  glutes: 'Glutes',
  calves: 'Calves',
  traps: 'Traps',
  adductors: 'Adductors',
  neck: 'Neck',
  abductors: 'Abductors',
};

const OTHER = equipmentLabels.other;

/** Display label of a stored equipment value. A null or unknown value reads as "Other". */
export function equipmentLabel(value: string | null): string {
  if (value === null) return OTHER;
  return (equipmentLabels as Record<string, string>)[value] ?? OTHER;
}

/** Display label of a stored muscle value; an unknown value is shown as stored. */
export function muscleLabel(value: string): string {
  return (muscleLabels as Record<string, string>)[value] ?? value;
}

export const exercisesCopy = {
  search: {
    clear: 'Clear search',
    close: 'Close',
    doneBefore: 'Done before',
    database: 'Exercise database',
    meta: (equipment: string, muscle: string) => `${equipment} · ${muscle}`,
    topSet: (kg: string, reps: number) => `${kg} × ${reps}`,
    inSession: 'In session',
    create: (query: string) => `Create “${query}”`,
    noMatch: (query: string) => `No exercise matches “${query}”.`,
    typeName: 'Type an exercise name.',
    catalogMissing: 'Exercise database not loaded. Restart the app to retry.',
    titles: {
      start: 'Start session',
      add: 'Add exercise',
      swap: 'Swap exercise',
    },
    swapReplacing: 'Replacing',
    swapScope: 'in this session only',
  },
  list: {
    title: 'Custom exercises',
    back: 'Back',
    emptyHeading: 'No custom exercises.',
    emptyBody: 'To create one, type a new name when adding an exercise to a session or workout.',
    error: 'Custom exercises could not be loaded.',
  },
  create: {
    title: 'New exercise',
    name: 'Name',
    equipment: 'Equipment',
    muscle: 'Primary muscle',
    loadType: 'Load type',
    external: 'External load',
    bodyweight: 'Bodyweight',
    bodyweightHelper: 'Logged kg is the load added to body weight.',
    back: 'Back to search',
    submit: 'Create exercise',
    nameRequired: 'Enter a name.',
    duplicate: 'An exercise with this name already exists.',
    failed: 'Exercise could not be saved. Try again.',
  },
  edit: {
    action: 'Edit',
    label: (name: string) => `Edit ${name}`,
    title: 'Edit exercise',
    submit: 'Save changes',
    back: 'Back to list',
    assisted: 'Assisted',
  },
  equipmentLabels,
  muscleLabels,
} as const;

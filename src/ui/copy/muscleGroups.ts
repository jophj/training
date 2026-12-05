import type { MuscleGroup } from '../../domain/stats/muscleGroups';

// Display names of the muscle groups (05-UI-SPEC). Neutral labels only.

const labels: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
  other: 'Other',
};

export function muscleGroupLabel(group: MuscleGroup): string {
  return labels[group];
}

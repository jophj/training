// Saved-workout list and workout editor copy (04-UI-SPEC Copywriting Contract). Neutral and
// descriptive: no praise, no exclamation marks, no record wording. kg only.

/** '1 exercise' / '{n} exercises'. */
export function exerciseCount(n: number): string {
  return n === 1 ? '1 exercise' : `${n} exercises`;
}

export const workoutsCopy = {
  list: {
    heading: 'Saved workouts',
    newButton: 'New workout',
    editLabel: (name: string) => `Edit ${name}`,
    start: 'Start',
    startLabel: (name: string) => `Start ${name}`,
    /** '5 exercises · last Mon 30 Nov · 7,850 kg'. */
    metaLast: (n: number, date: string, volumeKgText: string) =>
      `${exerciseCount(n)} \u00b7 last ${date} \u00b7 ${volumeKgText} kg`,
    /** '5 exercises · not done yet'. */
    metaNever: (n: number) => `${exerciseCount(n)} \u00b7 not done yet`,
    emptyHeading: 'No saved workouts.',
    emptyBody:
      'Create one with New workout, or open a finished session in History and save it as a workout.',
    error: 'Saved workouts could not be loaded. Restart the app to retry.',
  },
  exerciseCount,
  editor: {
    titleNew: 'New workout',
    titleEdit: 'Edit workout',
    back: 'Back',
    save: 'Save workout',
    menu: 'Workout menu',
    nameLabel: 'Name',
    namePlaceholder: 'Push, Pull, Legs…',
    nameRequired: 'Enter a name.',
    labelLabel: 'Session label',
    labelHelper: 'Sessions with the same label are compared for volume.',
    recentLabels: 'Recent labels',
    exercisesHeading: 'Exercises',
    exercisesEmpty: 'No exercises yet. Add the first one below.',
    addExercise: 'Add exercise',
    exercisesRequired: 'Add at least one exercise.',
    remove: (name: string) => `Remove ${name}`,
    duplicate: (name: string) => `${name} is already in this workout.`,
    saveFailed: 'Workout not saved. Try again.',
    loadFailed: 'This workout could not be loaded. Restart the app to retry.',
    missing: 'This workout no longer exists.',
    backToWorkouts: 'Back to workouts',
    /** Visually hidden polite announcement; a save is never celebrated. */
    saved: (name: string) => `${name} saved.`,
  },
} as const;

// Saved-workout list and workout editor copy (04-UI-SPEC Copywriting Contract). Neutral and
// descriptive: no praise, no exclamation marks, no record wording. kg only.

/** '1 exercise' / '{n} exercises'. */
export function exerciseCount(n: number): string {
  return n === 1 ? '1 exercise' : `${n} exercises`;
}

/** '1 workout' / '{n} workouts'. */
export function workoutCount(n: number): string {
  return n === 1 ? '1 workout' : `${n} workouts`;
}

export const workoutsCopy = {
  segments: {
    label: 'Workouts view',
    saved: 'Saved',
    history: 'History',
  },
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
  file: {
    heading: 'Workout files',
    help: 'Export saved workouts to share them, or import a workouts file. Import only adds workouts.',
    exportButton: 'Export workouts',
    exporting: 'Exporting',
    shareTitle: 'Training workouts',
    exported: (fileName: string) => `Exported ${fileName}.`,
    exportCancelled: 'Export cancelled.',
    exportFailed: 'Export failed.',
    nothingToExport: 'No saved workouts to export.',
    importButton: 'Import workouts',
    importing: 'Importing',
    imported: (n: number) => `Imported ${workoutCount(n)}.`,
    newExercises: (names: string) => `New exercises: ${names}.`,
    importFailed: 'Import failed. No workouts were added.',
    skillButton: 'Download AI skill',
    skillHelp:
      'SKILL.md teaches an AI assistant to write a workouts file for this app. Attach it to a chat with Claude, ChatGPT or Codex, or install it as a skill.',
    skillShareTitle: 'Training AI skill',
    skillSaved: (fileName: string) => `Saved ${fileName}.`,
    skillFailed: 'The skill file was not saved. Try again.',
    rejected: {
      too_large: 'This file is larger than 1 MB and was not imported.',
      not_json: 'This file is not a workouts file.',
      wrong_format: 'This file is not a workouts file.',
      backup: 'This file is a data backup. Import it in Settings, under Backup.',
      too_new:
        'This file was made by a newer version of Training. Update the app, then import it again.',
      invalid: (at: string) =>
        at === ''
          ? 'This workouts file could not be read. No workouts were added.'
          : `This workouts file has an error at ${at}. No workouts were added.`,
    },
  },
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
    exportWorkout: 'Export workout',
    exportFailed: 'Workout not exported. Try again.',
    pickFailed: 'Exercise not added. Try again.',
    loadFailed: 'This workout could not be loaded. Restart the app to retry.',
    missing: 'This workout no longer exists.',
    backToWorkouts: 'Back to workouts',
    /** Visually hidden polite announcement; a save is never celebrated. */
    saved: (name: string) => `${name} saved.`,
    inWorkout: 'In workout',
    discard: {
      title: 'Discard changes?',
      bodyExisting: (name: string) => `Changes to ${name} will not be saved.`,
      bodyNew: 'This workout will not be saved.',
      keep: 'Keep editing',
      confirm: 'Discard changes',
    },
    deleteWorkout: {
      menuItem: 'Delete workout',
      title: (name: string) => `Delete ${name}?`,
      body: 'The saved workout is deleted. Past sessions stay in History with their sets. This cannot be undone.',
      keep: 'Keep workout',
      confirm: 'Delete workout',
      /** Planner-added: UI-SPEC gives no string for this failure; it follows the other failure lines. */
      failed: 'Workout not deleted. Try again.',
    },
  },
} as const;

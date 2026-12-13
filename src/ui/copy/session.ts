// Session, Train improvise block, card and dialog copy (02-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise, no exclamation marks. kg only; RIR only.

function setCountText(n: number): string {
  return n === 1 ? '1 set' : `${n} sets`;
}

/** The neutral title of a session without a label. */
const UNTITLED = 'Workout';

export const sessionCopy = {
  untitled: UNTITLED,
  /** The label a session is shown under: '' (no label) reads as the neutral title. */
  displayLabel: (label: string) => (label === '' ? UNTITLED : label),
  train: {
    improviseLabel: 'Improvise — add exercises as you go',
    improviseName: 'Start session',
    activeHeading: 'Active session',
    activeMeta: (label: string, sets: number, minutes: number) =>
      `${label} · ${setCountText(sets)} · ${minutes} min`,
    resume: 'Resume session',
  },
  start: {
    labelField: 'Session label',
    labelPlaceholder: 'Push, Pull, Legs…',
    recentLabels: 'Recent labels',
    exerciseField: 'Exercise name',
    exercisePlaceholder: 'Bench press, squat, row…',
    labelRequired: 'Enter a session label.',
    failed: 'Session could not be started. Try again.',
    close: 'Close',
  },
  header: {
    meta: (minutes: number, sets: number) => `${minutes} min · ${setCountText(sets)}`,
    hardSets: (count: number) => `${count} hard ${count === 1 ? 'set' : 'sets'}`,
    finish: 'Finish session',
    menu: 'Session menu',
    discard: 'Discard session',
    addLabel: 'Add label',
    changeLabel: 'Change label',
  },
  /** The live-session label sheet; the field label, hint and recent heading are `start.*`. */
  label: {
    helper: 'Sessions with the same label are compared. Leave empty for no label.',
    save: 'Save label',
    failed: 'Label not saved. Try again.',
  },
  setCount: setCountText,
  /** The live-session reorder sheet; `moveUp`, `moveDown` and `moved` are shared with the editor. */
  reorder: {
    menuItem: 'Reorder exercises',
    title: 'Reorder exercises',
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
    done: 'Done',
    failed: 'Order not saved. Try again.',
    moved: (name: string, n: number, total: number) =>
      `${name} moved to position ${n} of ${total}.`,
  },
  card: {
    collapsedMeta: (n: number) => (n === 0 ? 'No sets' : setCountText(n)),
    empty: 'No sets logged.',
    columns: {
      set: 'SET',
      kg: 'KG',
      reps: 'REPS',
      rir: 'RIR',
      last: 'LAST',
    },
    tags: {
      warmup: 'Warm-up',
      drop: 'Drop',
    },
    /** Marker under the set number of this session's warm-up or drop set. */
    markers: {
      warmup: 'W',
      drop: 'D',
    },
    /** Prefix of the LAST cell's second line for a last-time warm-up or drop set. */
    lastPrefix: {
      warmup: 'W · ',
      drop: 'D · ',
    },
    lastLoadReps: (load: string, reps: number) => `${load}×${reps}`,
    lastRir: (rir: string) => `RIR ${rir}`,
    /** `load` is '80 kg' for an external load and 'BW+10' for a bodyweight exercise. */
    lastA11y: (load: string, reps: number, rir: string, kind: 'normal' | 'warmup' | 'drop') =>
      `Last time: ${load} × ${reps}, RIR ${rir}${
        kind === 'warmup' ? ', warm-up' : kind === 'drop' ? ', drop set' : ''
      }`,
    pendingRow: (n: number) => `Set ${n}, not logged`,
    nextSet: 'Next set',
    logged: 'Logged',
    logSet: (n: number) => `Log set ${n}`,
    swap: 'Swap exercise',
    remove: 'Remove exercise',
    menu: 'Exercise menu',
    countAsBodyweight: 'Count as bodyweight',
    loadTypeAnnounce: (name: string, bodyweight: boolean) =>
      bodyweight ? `${name} counts as bodyweight.` : `${name} counts as external load.`,
    loadTypeFailed: 'Load type was not changed. Try again.',
    add: 'Add exercise',
    unknownExercise: 'Unknown exercise',
    addFailed: 'Exercise could not be added. Try again.',
    removeFailed: 'Exercise could not be removed. Try again.',
  },
  /** The Finish sheet for a session that started from a saved workout (title, summary and the two
   * buttons reuse `dialogs.finish`). */
  finishSheet: {
    updateHeading: (workout: string) => `Update ${workout}`,
    helper: (workout: string) =>
      `Switched-on changes are saved to ${workout}. Everything else stays in this session only.`,
    removed: (name: string) => `Remove ${name}`,
    swapped: (old: string, next: string) => `Replace ${old} with ${next}`,
    added: (name: string) => `Add ${name}`,
    reordered: "Use this session's exercise order",
    countNone: (workout: string) => `${workout} stays as it is.`,
    countSome: (on: number, total: number, workout: string) =>
      `${on} of ${total} changes will be saved to ${workout}.`,
    failed: 'Session not finished. Try again.',
  },
  dialogs: {
    discard: {
      title: 'Discard session?',
      body: (sets: number) =>
        sets === 0
          ? 'This session has no sets.'
          : `${setCountText(sets)} will be deleted. This cannot be undone.`,
      keep: 'Keep session',
      confirm: 'Discard session',
    },
    remove: {
      title: (name: string) => `Remove ${name}?`,
      body: (sets: number) =>
        `Its ${sets} logged ${sets === 1 ? 'set' : 'sets'} in this session will be deleted.`,
      keep: 'Keep exercise',
      confirm: 'Remove exercise',
    },
    finish: {
      title: 'Finish session?',
      body: (sets: number, minutes: number) =>
        `${setCountText(sets)} · ${minutes} min, measured to the last set.`,
      keep: 'Keep logging',
      confirm: 'Finish session',
    },
    finishEmpty: {
      title: 'Discard session?',
      body: 'No sets were logged, so this session will not be saved.',
      keep: 'Keep logging',
      confirm: 'Discard session',
    },
    failed: 'Session was not changed. Try again.',
    stale: {
      title: 'Session still open',
      body: (label: string, lastActivity: string) => `${label}, last activity ${lastActivity}.`,
      resume: 'Resume session',
      finishAtLastSet: 'Finish at last set',
      discard: 'Discard session',
    },
  },
} as const;

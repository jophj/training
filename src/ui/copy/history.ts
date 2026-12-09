import { sessionCopy } from './session';
import { exerciseCount } from './workouts';

// History copy: session figures, the Train last-session card and the history list (04-UI-SPEC
// Copywriting Contract, D-28). Neutral and descriptive: no praise, no exclamation marks. The recap's
// two factual record tags live in recap.ts (D-04), not here. kg only.

/** Meta-line duration: '0 min' to '59 min', then '{h} h {m} min' ('1 h 12 min', '2 h 0 min'). */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Value of the duration cell, whose caption is 'min': '58', then '1 h 12'. */
export function formatStatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}`;
  }
  return `${Math.floor(minutes / 60)} h ${minutes % 60}`;
}

const startTimeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * The 24-hour start time of a session ('18:05') in the zone it was trained in. A zone the device
 * does not know falls back to the device zone rather than failing the screen.
 */
export function formatStartTime(ms: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    }).format(ms);
  } catch (error) {
    if (error instanceof RangeError) {
      return startTimeFormat.format(ms);
    }
    throw error;
  }
}

/** kg display for a set in a sentence: the plain kg, or 'BW' / 'BW+10' for bodyweight loads. */
export function loadSpoken(load: string): string {
  return load.startsWith('BW') ? load : `${load} kg`;
}

export function kindSuffix(kind: 'normal' | 'warmup' | 'drop'): string {
  return kind === 'warmup' ? ', warm-up' : kind === 'drop' ? ', drop set' : '';
}

export const historyCopy = {
  stats: {
    volumeCaption: 'kg volume',
    setsCaption: (n: number) => (n === 1 ? 'set' : 'sets'),
    minCaption: 'min',
    volumeLabel: (kg: string) => `Volume ${kg} kg`,
    setsLabel: (n: number) => sessionCopy.setCount(n),
    durationLabel: (duration: string) => `Duration ${duration}`,
  },
  last: {
    heading: (date: string, label: string) => `Last session · ${date} · ${label}`,
    openLabel: (label: string, date: string) => `Open last session, ${label}, ${date}`,
  },
  list: {
    rowFigures: (volumeKgText: string, sets: number, minutes: number) =>
      `${volumeKgText} kg · ${sessionCopy.setCount(sets)} · ${formatDuration(minutes)}`,
    showMore: 'Show more sessions',
    emptyHeading: 'No finished sessions.',
    emptyBody: 'Sessions appear here after Finish session.',
    error: 'History could not be loaded. Restart the app to retry.',
  },
  detail: {
    back: 'Back',
    meta: (date: string, time: string) => `${date} · ${time}`,
    menu: 'Session menu',
    deleteSession: 'Delete session',
    fromWorkout: (name: string) => `From ${name}`,
    hint: 'Tap a set to edit it.',
    cardMeta: (n: number, volumeKgText: string) =>
      `${sessionCopy.setCount(n)} · ${volumeKgText} kg`,
    cardMenu: 'Exercise menu',
    addSet: 'Add set',
    /** `load` is already formatted: '80', or 'BW' / 'BW+10' for a bodyweight exercise. */
    setRowLabel: (
      n: number,
      load: string,
      reps: number,
      rir: string,
      kind: 'normal' | 'warmup' | 'drop',
    ) => `Edit set ${n}: ${loadSpoken(load)} × ${reps}, RIR ${rir}${kindSuffix(kind)}`,
    missing: 'This session no longer exists.',
    backToHistory: 'Back to history',
    announce: {
      updated: (n: number) => `Set ${n} updated.`,
      added: (n: number) => `Set ${n} added.`,
      deleted: 'Set deleted. Later sets renumbered.',
      exerciseDeleted: (name: string) => `${name} deleted.`,
    },
  },
  menu: {
    exerciseHistory: 'Exercise history',
    renameLabel: 'Rename label',
    saveAsWorkout: 'Save as workout',
    changeExercise: 'Change exercise',
    deleteExercise: 'Delete exercise',
  },
  rename: {
    title: 'Rename label',
    save: 'Save label',
    failed: 'Label not saved. Try again.',
    announced: (label: string) => `Label changed to ${label}.`,
  },
  saveAs: {
    title: 'Save as workout',
    helper: (n: number, label: string) =>
      `${exerciseCount(n)} in this session's order, label ${label}.`,
    helperUnlabeled: (n: number) =>
      `${exerciseCount(n)} in this session's order. The name also becomes the label of the workout and of this session.`,
  },
  change: {
    title: 'Change exercise',
    bannerLead: 'Changing',
    bannerTail: (n: number) => `for ${sessionCopy.setCount(n)} in this session`,
    refused: (name: string) =>
      `${name} is already in this session. Edit or delete its sets instead.`,
    failed: 'Exercise could not be changed. Try again.',
    announced: (name: string) => `Sets moved to ${name}.`,
  },
  editSet: {
    deleteLabel: (n: number) => `Delete set ${n}`,
    close: 'Close without saving',
    save: 'Save set',
    add: (n: number) => `Add set ${n}`,
    prefillPrevious: (n: number) => `Prefilled from set ${n}.`,
    prefillDefault: 'No sets on this exercise. Default values.',
  },
  dialogs: {
    deleteSet: {
      title: (n: number) => `Delete set ${n}?`,
      body: (name: string, n: number, load: string, reps: number, rir: string) =>
        `${name}, set ${n}: ${loadSpoken(load)} × ${reps}, RIR ${rir}. Later sets are renumbered. This cannot be undone.`,
      keep: 'Keep set',
      confirm: 'Delete set',
      failed: 'Set not deleted. Try again.',
    },
    deleteOnlySet: {
      title: 'Delete session?',
      body: 'This is the only set in this session, so the whole session will be deleted. This cannot be undone.',
      keep: 'Keep session',
      confirm: 'Delete session',
    },
    deleteSession: {
      title: 'Delete session?',
      body: (n: number) =>
        `This session and its ${sessionCopy.setCount(n)} will be deleted. This cannot be undone.`,
      keep: 'Keep session',
      confirm: 'Delete session',
      failed: 'Session not deleted. Try again.',
    },
    deleteExercise: {
      title: (name: string) => `Delete ${name}?`,
      body: (n: number) =>
        `Its ${sessionCopy.setCount(n)} in this session will be deleted. This cannot be undone.`,
      keep: 'Keep exercise',
      confirm: 'Delete exercise',
      failed: 'Exercise not deleted. Try again.',
    },
    deleteExerciseSession: {
      title: 'Delete session?',
      body: (name: string) =>
        `${name} has every set in this session, so the whole session will be deleted. This cannot be undone.`,
      keep: 'Keep session',
      confirm: 'Delete session',
    },
  },
} as const;

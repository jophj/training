import { kindSuffix, loadSpoken } from './history';
import { formatVolumeKg } from './volume';

// Workout recap copy (06-UI-SPEC Copywriting Contract). Neutral and technical (PLAT-04, SC-3): no
// exclamation marks, no praise, no 'PR' or 'New', no streaks or badges. The two record tags are
// factual labels, not rewards (D-04). Finishing shows a recap, not a congratulation. kg only; RIR
// only. Every function returns a string for the copy guard's probe arguments (0, 1, 2, 'x').

const MINUS = '−';
const EM_DASH = '—';

/**
 * A signed whole-kg difference: '+430', '−1,240' (U+2212, never a hyphen-minus), '0'. A difference
 * that cannot be computed (null) reads '—'.
 */
export function formatSignedKg(diff: number | null): string {
  if (diff === null) return EM_DASH;
  if (diff === 0) return '0';
  return diff > 0 ? `+${formatVolumeKg(diff)}` : `${MINUS}${formatVolumeKg(Math.abs(diff))}`;
}

/** A signed whole-number difference without digit grouping: '+2', '−1', '0', '—' for null. */
export function formatSignedCount(diff: number | null): string {
  if (diff === null) return EM_DASH;
  if (diff === 0) return '0';
  return diff > 0 ? `+${diff}` : `${MINUS}${Math.abs(diff)}`;
}

export const recapCopy = {
  menu: {
    editSession: 'Edit session',
  },
  done: 'Done',
  doneEditing: 'Done editing',
  error: 'Recap could not be loaded. Restart the app to retry.',
  announce: {
    editing: 'Editing session.',
    recap: 'Session recap.',
  },
  comparison: {
    volume: (diffKg: number | null) =>
      diffKg === null ? formatSignedKg(diffKg) : `${formatSignedKg(diffKg)} kg`,
    sets: (diff: number | null) =>
      diff === null
        ? formatSignedCount(diff)
        : `${formatSignedCount(diff)} ${Math.abs(diff) === 1 ? 'set' : 'sets'}`,
    minutes: (diff: number | null) =>
      diff === null ? formatSignedCount(diff) : `${formatSignedCount(diff)} min`,
    separator: ' · ',
    /** Leading space: the line reads on from the last delta. */
    vs: (label: string, date: string) => ` vs ${label} · ${date}`,
    linkLabel: (label: string, date: string) => `Open the ${label} session of ${date}`,
    first: (label: string) => `First ${label} session`,
  },
  avgRir: {
    name: 'Average RIR',
    was: (value: string) => `was ${value}`,
    rowLabel: (value: string, was: string) =>
      was === '' ? `Average RIR ${value}` : `Average RIR ${value}, was ${was}`,
  },
  muscle: {
    title: 'Hard sets by muscle group',
    caption: (rir: string) => `RIR ≤ ${rir}`,
    rowLabel: (group: string, n: number) =>
      `${group}: ${n === 1 ? '1 hard set' : `${n} hard sets`}`,
  },
  exercises: {
    heading: 'Exercises',
    count: (n: number) => `${n}`,
  },
  exercise: {
    volumeCaption: 'kg volume',
    e1rmCaption: 'kg top-set e1RM',
    vs: (date: string) => `vs ${date}`,
    firstTime: 'First time',
    more: (absText: string, date: string) => `${absText} more than ${date}`,
    less: (absText: string, date: string) => `${absText} less than ${date}`,
    same: (date: string) => `same as ${date}`,
    volumeName: (kgText: string, comparison: string) =>
      comparison === ''
        ? `Working volume ${kgText} kg`
        : `Working volume ${kgText} kg, ${comparison}`,
    e1rmName: (valueText: string, comparison: string) =>
      comparison === ''
        ? `Top set e1RM ${valueText} kg`
        : `Top set e1RM ${valueText} kg, ${comparison}`,
  },
  tags: {
    bestE1rm: 'Best e1RM',
    heaviest: 'Heaviest set',
  },
  setRow: {
    /**
     * The recap set row's name. `load` is already formatted ('80', 'BW', 'BW+10'); `tagSuffix` is ''
     * or one of `tagSuffix` below (a record tag read after the set kind).
     */
    label: (
      n: number,
      load: string,
      reps: number,
      rir: string,
      kind: 'normal' | 'warmup' | 'drop',
      tagSuffix: string,
    ) => `Set ${n}: ${loadSpoken(load)} × ${reps}, RIR ${rir}${kindSuffix(kind)}${tagSuffix}`,
    tagSuffix: {
      bestE1rm: ', best e1RM',
      heaviest: ', heaviest set',
    },
  },
} as const;

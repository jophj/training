import type { Exercise, SetEntry } from '../../db/schema';
import { defaultLoad } from '../exercises/defaults';
import { KG_STEP_CENTI, kgIndex, repsIndex, rirIndex } from '../units';

/** Where the prefilled values came from. The Log sheet names the source and nothing more. */
export type PrefillSource =
  | { kind: 'last-time'; setNumber: number; set: SetEntry }
  | { kind: 'previous'; set: SetEntry }
  | { kind: 'default' };

/** Wheel-ready values: always on the wheel grids, so they map to an exact wheel position. */
export type Prefill = {
  weightCentikg: number;
  reps: number;
  rirHalves: number;
  source: PrefillSource;
};

function onGrid(set: Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves'>) {
  return {
    weightCentikg: kgIndex(set.weightCentikg) * KG_STEP_CENTI,
    reps: repsIndex(set.reps) + 1,
    rirHalves: rirIndex(set.rirHalves),
  };
}

/**
 * The values the wheels open on for the next set (LOG-02), applied literally: the latest
 * (highest-index) set of this exercise in this session, any set type, copying its kg, reps and RIR.
 * For the first set of the exercise in this session, the set with the same index in the last
 * finished session containing this exercise (any set type), else the equipment default. A recorded
 * value that is off the wheel grid (an import) snaps to the nearest wheel item.
 */
export function prefillSet(input: {
  lastTimeSets: readonly SetEntry[];
  sessionSets: readonly SetEntry[];
  setIndex: number;
  exercise: Pick<Exercise, 'equipment' | 'loadType'> | undefined;
}): Prefill {
  let previous: SetEntry | undefined;
  for (const entry of input.sessionSets) {
    if (previous === undefined || entry.index > previous.index) {
      previous = entry;
    }
  }
  if (previous) {
    return { ...onGrid(previous), source: { kind: 'previous', set: previous } };
  }

  const sameIndex = input.lastTimeSets.find((entry) => entry.index === input.setIndex);
  if (sameIndex) {
    return {
      ...onGrid(sameIndex),
      source: { kind: 'last-time', setNumber: input.setIndex + 1, set: sameIndex },
    };
  }

  const fallback = defaultLoad(input.exercise ?? { equipment: null, loadType: 'external' });
  return { ...onGrid(fallback), source: { kind: 'default' } };
}

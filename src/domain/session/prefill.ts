import type { Exercise, SetEntry } from '../../db/schema';

// RED stub: signatures only, no behaviour yet.
export type PrefillSource =
  | { kind: 'last-time'; setNumber: number; set: SetEntry }
  | { kind: 'previous'; set: SetEntry }
  | { kind: 'default' };

export type Prefill = {
  weightCentikg: number;
  reps: number;
  rirHalves: number;
  source: PrefillSource;
};

export function prefillSet(_input: {
  lastTimeSets: readonly SetEntry[];
  sessionSets: readonly SetEntry[];
  setIndex: number;
  exercise: Pick<Exercise, 'equipment' | 'loadType'> | undefined;
}): Prefill {
  return { weightCentikg: -1, reps: -1, rirHalves: -1, source: { kind: 'default' } };
}

import { describe, expect, it } from 'vitest';
import type { SetEntry } from '../../db/schema';
import { sessionMuscleRows } from './muscleSession';

// 06-05 D-01 / D-02: hard sets by trained muscle group for one session. Thresholds are half-RIR.

type Card = Parameters<typeof sessionMuscleRows>[0][number];

function set(rirHalves: number, patch: Partial<Pick<SetEntry, 'kind' | 'reps'>> = {}): SetEntry {
  return {
    id: `s-${Math.random()}`,
    sessionId: 'x',
    sessionExerciseId: 'x',
    exerciseId: 'x',
    index: 0,
    kind: 'normal',
    weightCentikg: 8000,
    reps: 8,
    rirHalves,
    loggedAt: 0,
    ...patch,
  };
}

function card(primaryMuscle: unknown | undefined, sets: SetEntry[], missing = false): Card {
  return {
    exercise: missing ? undefined : ({ primaryMuscle } as NonNullable<Card['exercise']>),
    sets,
  };
}

const chest = (...rirs: number[]) =>
  card(
    'chest',
    rirs.map((rir) => set(rir)),
  );
const back = (...rirs: number[]) =>
  card(
    'lats',
    rirs.map((rir) => set(rir)),
  );

describe('sessionMuscleRows', () => {
  it('counts hard sets per trained group and lists a trained group with none as 0', () => {
    expect(sessionMuscleRows([chest(2, 4), back(8)], 6)).toEqual([
      { group: 'chest', hardSets: 2 },
      { group: 'back', hardSets: 0 },
    ]);
  });

  it('follows the threshold as it is passed in', () => {
    expect(sessionMuscleRows([chest(2, 4), back(8)], 10)).toEqual([
      { group: 'chest', hardSets: 2 },
      { group: 'back', hardSets: 1 },
    ]);
    expect(sessionMuscleRows([chest(2, 4), back(8)], 0)).toEqual([
      { group: 'chest', hardSets: 0 },
      { group: 'back', hardSets: 0 },
    ]);
  });

  it('lets warm-up and 0-rep sets neither count nor mark a group trained', () => {
    const warmupOnly = card('lats', [set(0, { kind: 'warmup' }), set(0, { reps: 0 })]);
    expect(sessionMuscleRows([chest(2), warmupOnly], 6)).toEqual([{ group: 'chest', hardSets: 1 }]);
    const mixed = card('lats', [set(0, { kind: 'warmup' }), set(2)]);
    expect(sessionMuscleRows([mixed], 6)).toEqual([{ group: 'back', hardSets: 1 }]);
  });

  it('counts drop sets', () => {
    const drop = card('chest', [set(2, { kind: 'drop' })]);
    expect(sessionMuscleRows([drop], 6)).toEqual([{ group: 'chest', hardSets: 1 }]);
  });

  it('orders groups by the fixed group order regardless of card order', () => {
    const quads = card('quadriceps', [set(2)]);
    expect(sessionMuscleRows([quads, back(2), chest(2)], 6).map((row) => row.group)).toEqual([
      'chest',
      'back',
      'quads',
    ]);
  });

  it('counts a missing exercise row or a non-dataset muscle under other, listed last', () => {
    const missing = card(undefined, [set(2)], true);
    const odd = card('constructor', [set(2)]);
    const proto = card('__proto__', [set(8)]);
    expect(sessionMuscleRows([missing, odd, proto, chest(2)], 6)).toEqual([
      { group: 'chest', hardSets: 1 },
      { group: 'other', hardSets: 2 },
    ]);
  });

  it('sums two cards of the same group into one row', () => {
    const lats = card('lats', [set(2)]);
    const traps = card('traps', [set(2), set(8)]);
    expect(sessionMuscleRows([lats, traps], 6)).toEqual([{ group: 'back', hardSets: 2 }]);
  });

  it('returns no rows for no cards or only warm-ups', () => {
    expect(sessionMuscleRows([], 6)).toEqual([]);
    expect(sessionMuscleRows([card('chest', [set(2, { kind: 'warmup' })])], 6)).toEqual([]);
  });
});

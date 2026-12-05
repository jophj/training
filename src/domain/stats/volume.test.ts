import { describe, expect, it } from 'vitest';
import type { LoadType, SetEntry } from '../../db/schema';
import {
  barFractions,
  effectiveLoadCentikg,
  isWorkingSet,
  remainderDisplay,
  volumeCentikg,
  wholeKg,
} from './volume';

let counter = 0;

function entry(
  exerciseId: string,
  weightKg: number,
  reps: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  counter += 1;
  return {
    id: `s${counter}`,
    sessionId: 'a',
    sessionExerciseId: `se-${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg: Math.round(weightKg * 100),
    reps,
    rirHalves: 0,
    kind,
    loggedAt: counter,
  };
}

describe('remainderDisplay', () => {
  it.each([
    [785_000, 642_000, { kind: 'to-go', kg: 1430 }],
    [78_500, 78_451, { kind: 'to-go', kg: 1 }],
    [78_500, 78_500, { kind: 'over', kg: 0 }],
    [78_500, 79_999, { kind: 'over', kg: 14 }],
  ] as const)('last %i, current %i gives %j', (last, current, expected) => {
    expect(remainderDisplay(last, current)).toEqual(expected);
  });
});

describe('wholeKg', () => {
  it.each([
    [74_250, 743],
    [74_249, 742],
    [0, 0],
    [49, 0],
  ])('%i centikg is %i kg', (centi, kg) => {
    expect(wholeKg(centi)).toBe(kg);
  });
});

describe('barFractions', () => {
  it('puts the marker at 87.5% and the fill at about 71.6% for 6,420 of 7,850 kg', () => {
    const { fill, marker } = barFractions(785_000, 642_000);
    expect(marker).toBeCloseTo(0.875, 6);
    expect(fill).toBeCloseTo(0.7156, 3);
  });

  it('fills the track and moves the marker left once the total passes 114% of last time', () => {
    const { fill, marker } = barFractions(100_000, 120_000);
    expect(fill).toBe(1);
    expect(marker).toBeCloseTo(0.8333, 3);
  });

  it('keeps the marker at 87.5% right up to 114% of last time', () => {
    expect(barFractions(100_000, 114_000).marker).toBeCloseTo(0.875, 6);
  });

  it('has no fill and no marker when last time is 0 kg', () => {
    expect(barFractions(0, 50_000)).toEqual({ fill: 0, marker: 0 });
  });
});

describe('isWorkingSet and effectiveLoadCentikg', () => {
  it('counts normal and drop sets but not warm-ups', () => {
    expect(isWorkingSet({ kind: 'normal' })).toBe(true);
    expect(isWorkingSet({ kind: 'drop' })).toBe(true);
    expect(isWorkingSet({ kind: 'warmup' })).toBe(false);
  });

  it.each([
    ['external', 8_000, 8_240, 8_000],
    ['bodyweight', 1_000, 8_240, 9_240],
    ['bodyweight', 0, 8_240, 8_240],
    ['assisted', 3_000, 8_240, 3_000],
  ] as const)(
    '%s with %i added and %i bodyweight moves %i',
    (loadType, added, bodyweight, expected) => {
      expect(effectiveLoadCentikg(loadType, added, bodyweight)).toBe(expected);
    },
  );
});

describe('volumeCentikg', () => {
  const external = (): LoadType => 'external';

  it('sums load x reps over working sets and leaves warm-ups out', () => {
    const sets = [entry('a', 80, 8), entry('a', 80, 8), entry('a', 40, 10, 'warmup')];
    expect(volumeCentikg(sets, external, 0)).toBe(2 * 8_000 * 8);
  });

  it('counts drop sets', () => {
    expect(volumeCentikg([entry('a', 60, 10, 'drop')], external, 0)).toBe(60_000);
  });

  it('adds the bodyweight to a bodyweight exercise only', () => {
    const sets = [entry('pull', 10, 8), entry('bench', 80, 8)];
    const loadTypeOf = (id: string): LoadType => (id === 'pull' ? 'bodyweight' : 'external');
    expect(volumeCentikg(sets, loadTypeOf, 8_200)).toBe((8_200 + 1_000) * 8 + 8_000 * 8);
  });

  it('treats assisted as external', () => {
    expect(volumeCentikg([entry('a', 30, 10)], () => 'assisted', 8_200)).toBe(30_000);
  });

  it('is 0 for no sets', () => {
    expect(volumeCentikg([], external, 8_200)).toBe(0);
  });
});

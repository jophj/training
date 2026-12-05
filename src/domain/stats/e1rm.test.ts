import { describe, expect, it } from 'vitest';
import type { SetEntry } from '../../db/schema';
import { e1rmEligible, e1rmTenths, formatDeltaTenths, formatTenths, topE1rmTenths } from './e1rm';

function set(patch: Partial<SetEntry>): SetEntry {
  return {
    id: 's',
    sessionId: 'sess',
    sessionExerciseId: 'se',
    exerciseId: 'ex',
    index: 0,
    weightCentikg: 8_000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: 0,
    ...patch,
  };
}

describe('e1rmTenths (Epley on reps + RIR, integer tenths of kg)', () => {
  it.each([
    [8_250, 8, 2, 1_073], // 82.5 kg x 8, RIR 1: 107.25 rounds half up to 107.3
    [8_000, 8, 4, 1_067], // 80 kg x 8, RIR 2: 106.67
    [8_000, 8, 2, 1_040], // 80 kg x 8, RIR 1: 104.0
    [8_000, 7, 1, 1_000], // 80 kg x 7, RIR 0.5: 100.0
    [7_750, 6, 0, 930], // 77.5 kg x 6, RIR 0: 93.0
  ])('load %i centikg, %i reps, %i rir halves gives %i tenths', (load, reps, rirHalves, tenths) => {
    expect(e1rmTenths(load, reps, rirHalves)).toBe(tenths);
  });

  it('returns the load itself when reps + RIR is 1', () => {
    expect(e1rmTenths(10_000, 1, 0)).toBe(1_000);
  });

  it('follows Epley for a single with half a rep in reserve', () => {
    // 100 kg x (1 + 1.5/30) = 105.0 kg
    expect(e1rmTenths(10_000, 1, 1)).toBe(1_050);
  });

  it('rounds half up at a tenth', () => {
    // 82.5 x (1 + 9/30) = 107.25 kg: the .05 rounds up, not to even
    expect(e1rmTenths(8_250, 8, 2)).toBe(1_073);
  });

  it('works on centikg values that are not whole tenths of a kg', () => {
    // 80.05 kg x (1 + 8/30) = 101.3966 kg
    expect(e1rmTenths(8_005, 8, 0)).toBe(1_014);
  });
});

describe('e1rmEligible', () => {
  it('is false for a warm-up', () => {
    expect(e1rmEligible(set({ kind: 'warmup' }))).toBe(false);
  });

  it('is false for 30 kg x 12 at RIR 0 (effective reps 12)', () => {
    expect(e1rmEligible(set({ weightCentikg: 3_000, reps: 12, rirHalves: 0 }))).toBe(false);
  });

  it('is false for an imported set with 0 reps', () => {
    expect(e1rmEligible(set({ reps: 0, rirHalves: 0 }))).toBe(false);
  });

  it('is true for 10 reps at RIR 0 (effective reps exactly 10)', () => {
    expect(e1rmEligible(set({ reps: 10, rirHalves: 0 }))).toBe(true);
  });

  it('is false for 10 reps at RIR 0.5', () => {
    expect(e1rmEligible(set({ reps: 10, rirHalves: 1 }))).toBe(false);
  });

  it('is true for a drop set', () => {
    expect(e1rmEligible(set({ kind: 'drop' }))).toBe(true);
  });
});

describe('formatTenths', () => {
  it('shows one decimal', () => {
    expect(formatTenths(1_073)).toBe('107.3');
    expect(formatTenths(1_000)).toBe('100.0');
  });
});

describe('formatDeltaTenths', () => {
  it('signs a gain with +', () => {
    expect(formatDeltaTenths(1_073, 1_067)).toBe('+0.6');
  });

  it('signs a loss with U+2212', () => {
    expect(formatDeltaTenths(1_055, 1_067)).toBe('−1.2');
  });

  it('reads 0.0 with no sign when equal', () => {
    expect(formatDeltaTenths(1_067, 1_067)).toBe('0.0');
  });
});

describe('topE1rmTenths', () => {
  const external = (entry: SetEntry) => entry.weightCentikg;

  it('is null when no set is eligible', () => {
    expect(topE1rmTenths([], external)).toBeNull();
    expect(topE1rmTenths([set({ kind: 'warmup' }), set({ reps: 0, rirHalves: 0 })], external)).toBe(
      null,
    );
  });

  it('takes the best eligible set and ignores warm-ups and out-of-range sets', () => {
    const sets = [
      set({ weightCentikg: 8_000, reps: 8, rirHalves: 4 }),
      set({ weightCentikg: 8_000, reps: 8, rirHalves: 2 }),
      set({ weightCentikg: 20_000, reps: 3, rirHalves: 0, kind: 'warmup' }),
      set({ weightCentikg: 9_000, reps: 12, rirHalves: 0 }),
    ];
    expect(topE1rmTenths(sets, external)).toBe(1_067);
  });

  it('uses the effective load for a bodyweight exercise (80 kg + 10 kg added, 5 reps, RIR 0.5)', () => {
    const sets = [set({ weightCentikg: 1_000, reps: 5, rirHalves: 1 })];
    expect(topE1rmTenths(sets, (entry) => 8_000 + entry.weightCentikg)).toBe(1_065);
  });
});

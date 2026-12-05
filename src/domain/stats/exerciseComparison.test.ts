import { describe, expect, it } from 'vitest';
import type { SetEntry } from '../../db/schema';
import { exerciseFigures } from './exerciseComparison';

function set(weightKg: number, reps: number, rir: number, kind: SetEntry['kind'] = 'normal') {
  return {
    id: `s-${weightKg}-${reps}-${rir}-${kind}`,
    sessionId: 'sess',
    sessionExerciseId: 'se',
    exerciseId: 'ex',
    index: 0,
    weightCentikg: Math.round(weightKg * 100),
    reps,
    rirHalves: Math.round(rir * 2),
    kind,
    loggedAt: 0,
  } satisfies SetEntry;
}

describe('exerciseFigures', () => {
  const lastTime = [set(80, 8, 2), set(80, 8, 1), set(80, 7, 0.5), set(77.5, 6, 0)];

  it('sums working volume and counts working sets, warm-ups excluded', () => {
    const figures = exerciseFigures([...lastTime, set(40, 10, 4, 'warmup')], 'external', 0);

    expect(figures.volumeCentikg).toBe(230_500);
    expect(figures.workingCount).toBe(4);
  });

  it('takes the top-set e1RM over the eligible sets (80 x 8, RIR 2 is the best of last time)', () => {
    expect(exerciseFigures(lastTime, 'external', 0).topE1rmTenths).toBe(1_067);
  });

  it('is null for the e1RM when no set is eligible', () => {
    expect(exerciseFigures([set(40, 10, 4, 'warmup')], 'external', 0).topE1rmTenths).toBeNull();
    expect(exerciseFigures([], 'external', 0).topE1rmTenths).toBeNull();
  });

  it('adds the bodyweight to the load of a bodyweight exercise in both figures', () => {
    // (80 + 10) kg x 5 reps = 450 kg; e1RM of 90 kg x (1 + 5.5/30) = 106.5 kg
    const figures = exerciseFigures([set(10, 5, 0.5)], 'bodyweight', 8_000);

    expect(figures.volumeCentikg).toBe(45_000);
    expect(figures.topE1rmTenths).toBe(1_065);
  });

  it('ignores the bodyweight for an external load', () => {
    const figures = exerciseFigures([set(80, 8, 2)], 'external', 8_000);

    expect(figures.volumeCentikg).toBe(64_000);
    expect(figures.topE1rmTenths).toBe(1_067);
  });
});

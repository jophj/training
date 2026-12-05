import { describe, expect, it } from 'vitest';
import type { SetEntry, SetKind } from '../../db/schema';
import { kgIndex, repsIndex } from '../units';
import { prefillSet } from './prefill';

function entry(
  index: number,
  weightCentikg: number,
  reps: number,
  rirHalves: number,
  kind: SetKind = 'normal',
): SetEntry {
  return {
    id: `s${index}-${weightCentikg}`,
    sessionId: 's',
    sessionExerciseId: 'c',
    exerciseId: 'e',
    index,
    weightCentikg,
    reps,
    rirHalves,
    kind,
    loggedAt: 1000 + index,
  };
}

const BARBELL = { equipment: 'barbell', loadType: 'external' } as const;

describe('prefillSet', () => {
  it('uses the last-time set with the same index', () => {
    const lastTime = [entry(0, 6000, 10, 3), entry(1, 8250, 7, 1)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 1,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(8250);
    expect(result.reps).toBe(7);
    expect(result.rirHalves).toBe(1);
    expect(result.source.kind).toBe('last-time');
  });

  it('names the set number one above the index', () => {
    const lastTime = [entry(0, 6000, 10, 3), entry(1, 8250, 7, 1)];

    const { source } = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 1,
      exercise: BARBELL,
    });

    expect(source.kind === 'last-time' ? source.setNumber : -1).toBe(2);
    expect(source.kind === 'last-time' ? source.set.weightCentikg : -1).toBe(8250);
  });

  it('matches by index whatever the kind of the last-time set', () => {
    const lastTime = [entry(0, 2000, 12, 6, 'warmup')];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(2000);
    expect(result.source.kind).toBe('last-time');
  });

  it('prefers the previous set of this session over the same set last time', () => {
    const lastTime = [entry(0, 6000, 10, 3), entry(1, 8250, 7, 1)];
    const session = [entry(0, 9000, 5, 0)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: session,
      setIndex: 1,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(9000);
    expect(result.reps).toBe(5);
    expect(result.rirHalves).toBe(0);
    expect(result.source.kind).toBe('previous');
  });

  it('copies kg, reps and RIR of the highest-index set of this session', () => {
    const lastTime = [entry(3, 9500, 3, 0)];
    const session = [entry(0, 6000, 10, 3), entry(2, 7000, 6, 2), entry(1, 6500, 8, 2)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: session,
      setIndex: 3,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(7000);
    expect(result.reps).toBe(6);
    expect(result.rirHalves).toBe(2);
    expect(result.source.kind).toBe('previous');
    expect(result.source.kind === 'previous' ? result.source.set.index : -1).toBe(2);
  });

  it('falls back to the equipment default when last time has no set with this index', () => {
    const lastTime = [entry(1, 8250, 7, 1)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(2000);
    expect(result.reps).toBe(8);
    expect(result.rirHalves).toBe(4);
    expect(result.source.kind).toBe('default');
  });

  it('snaps an off-grid previous set of this session to the wheel grid', () => {
    const session = [entry(0, 8113, 0, 4)];

    const result = prefillSet({
      lastTimeSets: [],
      sessionSets: session,
      setIndex: 1,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(8125);
    expect(result.reps).toBe(1);
    expect(result.source.kind === 'previous' ? result.source.set.weightCentikg : -1).toBe(8113);
  });

  it('uses the previous set of this session when there is no history', () => {
    const session = [entry(0, 5000, 9, 4)];

    const { source, reps } = prefillSet({
      lastTimeSets: [],
      sessionSets: session,
      setIndex: 1,
      exercise: BARBELL,
    });

    expect(source.kind).toBe('previous');
    expect(reps).toBe(9);
  });

  it('uses the equipment default when there is neither history nor a previous set', () => {
    const result = prefillSet({
      lastTimeSets: [],
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(2000);
    expect(result.reps).toBe(8);
    expect(result.rirHalves).toBe(4);
    expect(result.source.kind).toBe('default');
  });

  it('uses the default of unknown equipment for an exercise whose row is missing', () => {
    const result = prefillSet({
      lastTimeSets: [],
      sessionSets: [],
      setIndex: 0,
      exercise: undefined,
    });

    expect(result.weightCentikg).toBe(0);
    expect(result.source.kind).toBe('default');
  });

  it('maps an imported 600 kg to the 500 kg wheel item', () => {
    const lastTime = [entry(0, 60000, 8, 4)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(kgIndex(result.weightCentikg)).toBe(2000);
    expect(result.weightCentikg).toBe(50000);
  });

  it('maps imported 0 reps to the 1 rep wheel item', () => {
    const lastTime = [entry(0, 6000, 0, 4)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(repsIndex(result.reps)).toBe(0);
    expect(result.reps).toBe(1);
  });

  it('snaps an off-grid 81.13 kg to 81.25 kg', () => {
    const lastTime = [entry(0, 8113, 8, 4)];

    const result = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(result.weightCentikg).toBe(8125);
  });

  it('keeps the recorded values in the source set, not the snapped ones', () => {
    const lastTime = [entry(0, 8113, 8, 4)];

    const { source } = prefillSet({
      lastTimeSets: lastTime,
      sessionSets: [],
      setIndex: 0,
      exercise: BARBELL,
    });

    expect(source.kind === 'last-time' ? source.set.weightCentikg : -1).toBe(8113);
  });
});

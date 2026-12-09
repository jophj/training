import { describe, expect, it } from 'vitest';
import { formatSignedCount, formatSignedKg, recapCopy } from './recap';

const MINUS = '−';

describe('formatSignedKg', () => {
  it.each([
    [430, '+430'],
    [1240, '+1,240'],
    [-1240, `${MINUS}1,240`],
    [-1, `${MINUS}1`],
    [0, '0'],
    [null, '—'],
  ] as const)('%s reads %s', (diff, text) => {
    expect(formatSignedKg(diff)).toBe(text);
  });

  it('never uses a hyphen-minus', () => {
    expect(formatSignedKg(-5)).not.toContain('-');
    expect(formatSignedCount(-5)).not.toContain('-');
  });
});

describe('formatSignedCount', () => {
  it.each([
    [2, '+2'],
    [-1, `${MINUS}1`],
    [1000, '+1000'],
    [0, '0'],
    [null, '—'],
  ] as const)('%s reads %s', (diff, text) => {
    expect(formatSignedCount(diff)).toBe(text);
  });
});

describe('recapCopy comparison deltas', () => {
  it.each([
    [430, '+430 kg'],
    [-1240, `${MINUS}1,240 kg`],
    [0, '0 kg'],
    [null, '—'],
  ] as const)('volume %s reads %s', (diff, text) => {
    expect(recapCopy.comparison.volume(diff)).toBe(text);
  });

  it.each([
    [1, '+1 set'],
    [2, '+2 sets'],
    [-1, `${MINUS}1 set`],
    [-2, `${MINUS}2 sets`],
    [0, '0 sets'],
    [null, '—'],
  ] as const)('sets %s reads %s', (diff, text) => {
    expect(recapCopy.comparison.sets(diff)).toBe(text);
  });

  it.each([
    [-4, `${MINUS}4 min`],
    [75, '+75 min'],
    [0, '0 min'],
    [null, '—'],
  ] as const)('minutes %s reads %s', (diff, text) => {
    expect(recapCopy.comparison.minutes(diff)).toBe(text);
  });

  it('builds the baseline phrases', () => {
    expect(recapCopy.comparison.vs('Pull', 'Tue 1 Dec')).toBe(' vs Pull · Tue 1 Dec');
    expect(recapCopy.comparison.linkLabel('Pull', 'Tue 1 Dec')).toBe(
      'Open the Pull session of Tue 1 Dec',
    );
    expect(recapCopy.comparison.first('Pull')).toBe('First Pull session');
  });
});

describe('recapCopy rows', () => {
  it('names the average RIR row with and without a baseline', () => {
    expect(recapCopy.avgRir.rowLabel('1.4', '1.8')).toBe('Average RIR 1.4, was 1.8');
    expect(recapCopy.avgRir.rowLabel('1.4', '')).toBe('Average RIR 1.4');
    expect(recapCopy.avgRir.was('1.8')).toBe('was 1.8');
  });

  it('names a muscle row in the singular and the plural', () => {
    expect(recapCopy.muscle.rowLabel('Chest', 1)).toBe('Chest: 1 hard set');
    expect(recapCopy.muscle.rowLabel('Chest', 4)).toBe('Chest: 4 hard sets');
    expect(recapCopy.muscle.rowLabel('Chest', 0)).toBe('Chest: 0 hard sets');
    expect(recapCopy.muscle.caption('3')).toBe('RIR ≤ 3');
  });

  it('names the exercise figures with and without a comparison', () => {
    expect(
      recapCopy.exercise.volumeName('1,280', recapCopy.exercise.more('240', 'Tue 1 Dec')),
    ).toBe('Working volume 1,280 kg, 240 more than Tue 1 Dec');
    expect(recapCopy.exercise.volumeName('1,280', '')).toBe('Working volume 1,280 kg');
    expect(recapCopy.exercise.e1rmName('107.3', recapCopy.exercise.less('3.5', 'Tue 1 Dec'))).toBe(
      'Top set e1RM 107.3 kg, 3.5 less than Tue 1 Dec',
    );
    expect(recapCopy.exercise.e1rmName('107.3', recapCopy.exercise.same('Tue 1 Dec'))).toBe(
      'Top set e1RM 107.3 kg, same as Tue 1 Dec',
    );
    expect(recapCopy.exercise.e1rmName('107.3', '')).toBe('Top set e1RM 107.3 kg');
    expect(recapCopy.exercise.vs('Tue 1 Dec')).toBe('vs Tue 1 Dec');
  });

  it('names a set row with its kind and record tags', () => {
    expect(recapCopy.setRow.label(1, '80', 8, '2', 'normal', '')).toBe('Set 1: 80 kg × 8, RIR 2');
    expect(
      recapCopy.setRow.label(2, 'BW+10', 6, '1', 'drop', recapCopy.setRow.tagSuffix.heaviest),
    ).toBe('Set 2: BW+10 × 6, RIR 1, drop set, heaviest set');
    expect(
      recapCopy.setRow.label(3, 'BW', 5, '0.5', 'warmup', recapCopy.setRow.tagSuffix.bestE1rm),
    ).toBe('Set 3: BW × 5, RIR 0.5, warm-up, best e1RM');
  });
});

// The copy catalog guard covers praise, streak and badge wording; the recap adds two word rules
// of its own (06-UI-SPEC): no 'PR' and no 'New' anywhere.
function collect(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
  } else if (typeof value === 'function') {
    for (const sample of [0, 1, 2, 'x']) {
      try {
        const result = (value as (...args: unknown[]) => unknown)(
          ...Array.from({ length: value.length }, () => sample),
        );
        if (typeof result === 'string') out.push(result);
      } catch {
        // A sample the function cannot take is skipped.
      }
    }
  } else if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) collect(child, out);
  }
}

describe('recapCopy word rules (SC-3, PLAT-04)', () => {
  it('has no exclamation mark, no PR and no New in any string', () => {
    const leaves: string[] = [];
    collect(recapCopy, leaves);
    expect(leaves.length).toBeGreaterThan(40);
    for (const leaf of leaves) {
      expect(leaf, leaf).not.toContain('!');
      expect(leaf, leaf).not.toMatch(/\bPR\b/);
      expect(leaf, leaf).not.toMatch(/\bNew\b/);
    }
  });
});

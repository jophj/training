import { describe, expect, it } from 'vitest';
import {
  formatMmSs,
  nextTickDelay,
  parseRestTimerRow,
  type RestTimerRow,
  restPhase,
} from './restTimer';

const STARTED_AT = 10_000_000;
const row: RestTimerRow = { sessionId: 's1', setId: 'set1', startedAt: STARTED_AT };

describe('restPhase', () => {
  it('reads 0 at the start', () => {
    expect(restPhase(row, STARTED_AT)).toEqual({ kind: 'running', elapsedSeconds: 0 });
  });

  it('rounds down to whole seconds', () => {
    expect(restPhase(row, STARTED_AT + 59_999)).toEqual({ kind: 'running', elapsedSeconds: 59 });
    expect(restPhase(row, STARTED_AT + 60_000)).toEqual({ kind: 'running', elapsedSeconds: 60 });
  });

  it('keeps running after an hour: no end, no hide', () => {
    expect(restPhase(row, STARTED_AT + 3_600_000)).toEqual({
      kind: 'running',
      elapsedSeconds: 3600,
    });
  });

  it('reads 0 when the clock is before the start', () => {
    expect(restPhase(row, STARTED_AT - 5_000)).toEqual({ kind: 'running', elapsedSeconds: 0 });
  });

  it('is hidden without a row', () => {
    expect(restPhase(null, STARTED_AT)).toEqual({ kind: 'hidden' });
  });
});

describe('nextTickDelay', () => {
  it('waits a full second exactly on the start and on any boundary', () => {
    expect(nextTickDelay(row, STARTED_AT)).toBe(1000);
    expect(nextTickDelay(row, STARTED_AT + 7_000)).toBe(1000);
  });

  it('waits the 750 ms left to the next whole second counted from the start', () => {
    expect(nextTickDelay(row, STARTED_AT + 250)).toBe(750);
    expect(nextTickDelay(row, STARTED_AT + 61_250)).toBe(750);
  });

  it('stays within 1..1000 when the clock is before the start', () => {
    for (const offset of [-1, -250, -999, -1000, -1500, -60_001]) {
      const delay = nextTickDelay(row, STARTED_AT + offset);
      expect(delay).toBeGreaterThanOrEqual(1);
      expect(delay).toBeLessThanOrEqual(1000);
    }
    expect(nextTickDelay(row, STARTED_AT - 250)).toBe(250);
  });
});

describe('formatMmSs', () => {
  it('formats whole seconds with unpadded minutes', () => {
    expect(formatMmSs(120)).toBe('2:00');
    expect(formatMmSs(5)).toBe('0:05');
    expect(formatMmSs(599)).toBe('9:59');
    expect(formatMmSs(600)).toBe('10:00');
    expect(formatMmSs(3600)).toBe('60:00');
  });
});

describe('parseRestTimerRow', () => {
  it('accepts a complete row and returns exactly the three fields', () => {
    expect(parseRestTimerRow(row)).toEqual(row);
  });

  it('ignores the end time an older version stored next to the start', () => {
    const parsed = parseRestTimerRow({ ...row, endsAt: STARTED_AT + 120_000 });
    expect(parsed).toEqual(row);
    expect(Object.keys(parsed ?? {}).sort()).toEqual(['sessionId', 'setId', 'startedAt']);
  });

  it('rejects null, strings and numbers', () => {
    expect(parseRestTimerRow(null)).toBeNull();
    expect(parseRestTimerRow(undefined)).toBeNull();
    expect(parseRestTimerRow('x')).toBeNull();
    expect(parseRestTimerRow(42)).toBeNull();
  });

  it('rejects a row with a missing or mistyped field', () => {
    expect(parseRestTimerRow({ ...row, sessionId: 7 })).toBeNull();
    expect(parseRestTimerRow({ sessionId: 's1', startedAt: 1 })).toBeNull();
    expect(parseRestTimerRow({ ...row, startedAt: '1' })).toBeNull();
    expect(parseRestTimerRow({ sessionId: 's', setId: 't' })).toBeNull();
  });

  it('rejects NaN and infinite times', () => {
    expect(parseRestTimerRow({ ...row, startedAt: Number.NaN })).toBeNull();
    expect(parseRestTimerRow({ ...row, startedAt: Number.POSITIVE_INFINITY })).toBeNull();
  });
});

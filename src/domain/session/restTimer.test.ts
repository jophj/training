import { describe, expect, it } from 'vitest';
import {
  adjustEnd,
  canLengthen,
  formatMmSs,
  HIDE_AFTER_MS,
  MAX_REMAINING_MS,
  nextTickDelay,
  parseRestTimerRow,
  type RestTimerRow,
  restPhase,
} from './restTimer';

const ENDS_AT = 10_000_000;
const row: RestTimerRow = {
  sessionId: 's1',
  setId: 'set1',
  startedAt: ENDS_AT - 120_000,
  endsAt: ENDS_AT,
};

describe('restPhase', () => {
  it('reads running 1 s one millisecond before the end (rounded up)', () => {
    expect(restPhase(row, ENDS_AT - 1)).toEqual({ kind: 'running', displaySeconds: 1 });
  });

  it('reads running 120 s two minutes before the end', () => {
    expect(restPhase(row, ENDS_AT - 120_000)).toEqual({ kind: 'running', displaySeconds: 120 });
  });

  it('reads over 0 exactly at the end', () => {
    expect(restPhase(row, ENDS_AT)).toEqual({ kind: 'over', overSeconds: 0 });
  });

  it('counts the overtime in whole seconds, rounded down', () => {
    expect(restPhase(row, ENDS_AT + 42_500)).toEqual({ kind: 'over', overSeconds: 42 });
  });

  it('is hidden more than ten minutes after the end, and still over exactly at ten minutes', () => {
    expect(restPhase(row, ENDS_AT + HIDE_AFTER_MS)).toEqual({ kind: 'over', overSeconds: 600 });
    expect(restPhase(row, ENDS_AT + HIDE_AFTER_MS + 1)).toEqual({ kind: 'hidden' });
  });

  it('is hidden without a row', () => {
    expect(restPhase(null, ENDS_AT)).toEqual({ kind: 'hidden' });
  });
});

describe('nextTickDelay', () => {
  it('waits the 250 ms left to the next whole second counted from the end', () => {
    expect(nextTickDelay(row, ENDS_AT - 5_250)).toBe(250);
  });

  it('waits a full second when exactly on a boundary', () => {
    expect(nextTickDelay(row, ENDS_AT - 5_000)).toBe(1000);
    expect(nextTickDelay(row, ENDS_AT)).toBe(1000);
  });

  it('keeps the same alignment after the end', () => {
    expect(nextTickDelay(row, ENDS_AT + 1_750)).toBe(250);
  });
});

describe('adjustEnd and canLengthen', () => {
  it('moves the end 30 s back with 90 s left, leaving 60 s', () => {
    const now = ENDS_AT - 90_000;
    expect(adjustEnd(row, -30_000, now)).toEqual({ ...row, endsAt: now + 60_000 });
  });

  it('returns null when 30 s back reaches now (the rest ends silently)', () => {
    expect(adjustEnd(row, -30_000, ENDS_AT - 20_000)).toBeNull();
  });

  it('moves the end 30 s forward', () => {
    const now = ENDS_AT - 60_000;
    expect(adjustEnd(row, 30_000, now)).toEqual({ ...row, endsAt: ENDS_AT + 30_000 });
  });

  it('caps the remaining time at 10:00 when 30 s forward would go past it', () => {
    const now = ENDS_AT - 580_000;
    expect(adjustEnd(row, 30_000, now)).toEqual({ ...row, endsAt: now + MAX_REMAINING_MS });
  });

  it('allows lengthening up to 9:30 remaining and not above', () => {
    expect(canLengthen(row, ENDS_AT - 570_000)).toBe(true);
    expect(canLengthen(row, ENDS_AT - 570_001)).toBe(false);
    expect(canLengthen(row, ENDS_AT - 580_000)).toBe(false);
  });
});

describe('formatMmSs', () => {
  it('formats whole seconds with unpadded minutes', () => {
    expect(formatMmSs(120)).toBe('2:00');
    expect(formatMmSs(5)).toBe('0:05');
    expect(formatMmSs(599)).toBe('9:59');
    expect(formatMmSs(600)).toBe('10:00');
  });
});

describe('parseRestTimerRow', () => {
  it('accepts a complete row', () => {
    expect(parseRestTimerRow(row)).toEqual(row);
  });

  it('rejects null, strings and arrays of nothing', () => {
    expect(parseRestTimerRow(null)).toBeNull();
    expect(parseRestTimerRow(undefined)).toBeNull();
    expect(parseRestTimerRow('x')).toBeNull();
    expect(parseRestTimerRow(42)).toBeNull();
  });

  it('rejects a row with a missing or mistyped field', () => {
    expect(parseRestTimerRow({ ...row, sessionId: undefined })).toBeNull();
    expect(parseRestTimerRow({ ...row, setId: 7 })).toBeNull();
    expect(parseRestTimerRow({ ...row, startedAt: '1' })).toBeNull();
    expect(parseRestTimerRow({ sessionId: 's', setId: 't', startedAt: 1 })).toBeNull();
  });

  it('rejects NaN and infinite times', () => {
    expect(parseRestTimerRow({ ...row, endsAt: Number.NaN })).toBeNull();
    expect(parseRestTimerRow({ ...row, startedAt: Number.POSITIVE_INFINITY })).toBeNull();
  });
});

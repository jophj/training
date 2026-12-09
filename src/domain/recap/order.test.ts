import { describe, expect, it } from 'vitest';
import { startedBefore } from './order';

describe('startedBefore', () => {
  it('is true for an earlier startedAt and false for a later one', () => {
    expect(startedBefore({ id: 'z', startedAt: 1 }, { id: 'a', startedAt: 2 })).toBe(true);
    expect(startedBefore({ id: 'a', startedAt: 2 }, { id: 'z', startedAt: 1 })).toBe(false);
  });

  it('orders an equal startedAt by id', () => {
    expect(startedBefore({ id: 'a', startedAt: 5 }, { id: 'b', startedAt: 5 })).toBe(true);
    expect(startedBefore({ id: 'c', startedAt: 5 }, { id: 'b', startedAt: 5 })).toBe(false);
  });

  it('is false for the same session', () => {
    expect(startedBefore({ id: 'a', startedAt: 5 }, { id: 'a', startedAt: 5 })).toBe(false);
  });

  it('is the strict inverse of the other direction for distinct sessions', () => {
    const x = { id: 'x', startedAt: 7 };
    const y = { id: 'y', startedAt: 7 };
    expect(startedBefore(x, y)).not.toBe(startedBefore(y, x));
  });
});

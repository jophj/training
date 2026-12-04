import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './ids';

afterEach(() => {
  vi.useRealTimers();
});

describe('newId', () => {
  it('gives 1000 ids from one millisecond that are unique and sort in creation order', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 4, 18, 0, 0));
    const ids = Array.from({ length: 1000 }, () => newId());
    expect(new Set(ids).size).toBe(1000);
    expect([...ids].sort()).toEqual(ids);
  });

  it('gives 26-character Crockford ids', () => {
    expect(newId()).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });
});

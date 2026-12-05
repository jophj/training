import { describe, expect, it } from 'vitest';
import { changedSetFields, pastSetStamp, renumberedOrders, renumberedSets } from './invariants';

describe('pastSetStamp', () => {
  it('uses the loggedAt of the highest-index set of the card', () => {
    const sets = [
      { index: 1, loggedAt: 2000 },
      { index: 0, loggedAt: 1000 },
    ];
    expect(pastSetStamp(sets, 500)).toBe(2000);
  });

  it('is not the largest loggedAt when the highest index is older', () => {
    const sets = [
      { index: 0, loggedAt: 3000 },
      { index: 1, loggedAt: 2000 },
    ];
    expect(pastSetStamp(sets, 500)).toBe(2000);
  });

  it('falls back to the session start for a card with no sets', () => {
    expect(pastSetStamp([], 500)).toBe(500);
  });
});

describe('renumberedSets', () => {
  it('moves the sets after a gap down so the indexes read 0..n-1', () => {
    const sets = [
      { id: 'a', index: 0 },
      { id: 'b', index: 2 },
      { id: 'c', index: 3 },
    ];
    expect(renumberedSets(sets)).toEqual([
      { id: 'b', index: 1 },
      { id: 'c', index: 2 },
    ]);
  });

  it('orders by index, then id, whatever the order of the list', () => {
    const sets = [
      { id: 'z', index: 1 },
      { id: 'y', index: 1 },
      { id: 'x', index: 0 },
    ];
    expect(renumberedSets(sets)).toEqual([{ id: 'z', index: 2 }]);
  });

  it('returns nothing when the numbering is already contiguous', () => {
    expect(
      renumberedSets([
        { id: 'a', index: 0 },
        { id: 'b', index: 1 },
      ]),
    ).toEqual([]);
  });
});

describe('renumberedOrders', () => {
  it('moves the card after a gap down by one', () => {
    const cards = [
      { id: 'a', order: 0 },
      { id: 'b', order: 2 },
    ];
    expect(renumberedOrders(cards)).toEqual([{ id: 'b', order: 1 }]);
  });

  it('returns nothing when the order is already contiguous', () => {
    expect(renumberedOrders([{ id: 'a', order: 0 }])).toEqual([]);
  });
});

describe('changedSetFields', () => {
  const set = { weightCentikg: 8000, reps: 8, rirHalves: 4, kind: 'normal' as const };

  it('keeps only the fields that differ', () => {
    expect(changedSetFields(set, { weightCentikg: 8250, reps: 8 })).toEqual({
      weightCentikg: 8250,
    });
  });

  it('ignores equal fields and returns nothing for an identical patch', () => {
    expect(changedSetFields(set, { weightCentikg: 8000, kind: 'normal' })).toEqual({});
    expect(changedSetFields(set, {})).toEqual({});
  });

  it('carries a changed kind and rirHalves', () => {
    expect(changedSetFields(set, { kind: 'drop', rirHalves: 0 })).toEqual({
      kind: 'drop',
      rirHalves: 0,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { moveItem } from './lists';

describe('moveItem', () => {
  it('swaps an item with the neighbour above', () => {
    expect(moveItem(['a', 'b', 'c'], 1, 'up')).toEqual(['b', 'a', 'c']);
  });

  it('swaps an item with the neighbour below', () => {
    expect(moveItem(['a', 'b', 'c'], 1, 'down')).toEqual(['a', 'c', 'b']);
  });

  it('returns the same array for a move past the end', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 2, 'down')).toBe(list);
  });

  it('returns the same array for a move past the start', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 'up')).toBe(list);
  });

  it('returns the same array for an index that is not an item', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, -1, 'down')).toBe(list);
    expect(moveItem(list, 2, 'up')).toBe(list);
    expect(moveItem([], 0, 'down')).toEqual([]);
  });

  it('never mutates the input and returns a new array for a real move', () => {
    const list = Object.freeze(['a', 'b', 'c']);
    const moved = moveItem(list, 2, 'up');
    expect(moved).not.toBe(list);
    expect(list).toEqual(['a', 'b', 'c']);
    expect(moved).toEqual(['a', 'c', 'b']);
  });
});

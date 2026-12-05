/**
 * Swaps the item at `index` with its neighbour above ('up', index - 1) or below ('down', index + 1)
 * and returns a new array. When the neighbour does not exist (the first item moved up, the last one
 * moved down) or `index` is not an item, the input array itself is returned unchanged. The input is
 * never mutated. Shared by the live-session reorder sheet and the saved-workout editor.
 */
export function moveItem<T>(
  list: readonly T[],
  index: number,
  direction: 'up' | 'down',
): readonly T[] {
  const target = direction === 'up' ? index - 1 : index + 1;
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return list;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  const moved = next[index] as T;
  next[index] = next[target] as T;
  next[target] = moved;
  return next;
}

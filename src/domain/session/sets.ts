import type { SetEntry, SetKind } from '../../db/schema';

// RED stub: signatures only, no behaviour yet.
export function nextSetIndex(_sets: readonly SetEntry[]): number {
  return -1;
}

export function stickyKind(_sets: readonly SetEntry[]): SetKind {
  return 'drop';
}

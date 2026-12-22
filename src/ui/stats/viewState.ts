import { useSyncExternalStore } from 'react';
import type { RangeId } from '../../domain/stats/weeks';

// The Stats view state (D-29): the range, the muscle segment and the scroll position live in module
// memory only. They survive tab switches and the round trip to the exercise page, and reset to
// 12w, Hard sets and the top when the app restarts. Nothing is written to settings, the URL or
// storage.

export type StatsSegment = 'hard' | 'volume';

type StatsView = { range: RangeId; segment: StatsSegment };

const DEFAULT_VIEW: StatsView = { range: '12w', segment: 'hard' };

let view: StatsView = DEFAULT_VIEW;
let scrollTop = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): StatsView {
  return view;
}

/** The current range and muscle segment; re-renders when either changes. */
export function useStatsView(): StatsView {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** The range chosen now, for reading the figures before Stats opens. */
export function readStatsRange(): RangeId {
  return view.range;
}

export function setStatsRange(range: RangeId): void {
  if (view.range === range) return;
  view = { ...view, range };
  emit();
}

export function setStatsSegment(segment: StatsSegment): void {
  if (view.segment === segment) return;
  view = { ...view, segment };
  emit();
}

/** The saved Stats scroll offset in px (0 after a restart). */
export function readStatsScroll(): number {
  return scrollTop;
}

/** Remembers the scroll offset; never notifies, so scrolling never re-renders. */
export function saveStatsScroll(top: number): void {
  scrollTop = top;
}

/** Restores the defaults. For tests; in the app the state lives until the page reloads. */
export function resetStatsView(): void {
  view = DEFAULT_VIEW;
  scrollTop = 0;
  emit();
}

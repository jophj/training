import type { SetEntry } from '../../db/schema';

// Estimated one-rep max (LOG-04, EXER-04). Not implemented yet: the RED commit of 03-04 task 2
// carries these placeholders so the tests compile and fail on their assertions.

export function e1rmEligible(_set: Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>): boolean {
  return false;
}

export function e1rmTenths(_loadCentikg: number, _reps: number, _rirHalves: number): number {
  return 0;
}

export function topE1rmTenths(
  _sets: readonly SetEntry[],
  _loadOf: (set: SetEntry) => number,
): number | null {
  return null;
}

export function formatTenths(_tenths: number): string {
  return '';
}

export function formatDeltaTenths(_thisTenths: number, _lastTenths: number): string {
  return '';
}

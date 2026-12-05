import type { SessionExercise, SetEntry } from '../../db/schema';

/** The fields of a past set the history editor may change. Time, index and ids never change. */
export type SetPatch = Partial<Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>>;

export function renumberedSets(
  _sets: readonly Pick<SetEntry, 'id' | 'index'>[],
): { id: string; index: number }[] {
  throw new Error('not implemented');
}

export function renumberedOrders(
  _cards: readonly Pick<SessionExercise, 'id' | 'order'>[],
): { id: string; order: number }[] {
  throw new Error('not implemented');
}

export function pastSetStamp(
  _cardSets: readonly Pick<SetEntry, 'index' | 'loggedAt'>[],
  _sessionStartedAt: number,
): number {
  throw new Error('not implemented');
}

export function changedSetFields(
  _set: Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>,
  _patch: SetPatch,
): SetPatch {
  throw new Error('not implemented');
}

import type { TrainingDb } from '../../db/schema';
import { changedSetFields, renumberedSets, type SetPatch } from '../../domain/history/invariants';
import { isValidSetValues } from '../../domain/session/sets';

// Live-session set edits: the counterpart of the history edits in historyEdit.ts. They accept only
// the active session, which the history commands refuse (D-26), and they never write a timestamp,
// so "last time" ordering and the rest stopwatch stay as they are. Each reads fresh inside one
// read-write transaction with an explicit table list, returns `not_found` for a row that is gone,
// and logs only the error name on failure.

export type UpdateLiveSetOutcome =
  | { kind: 'updated' }
  | { kind: 'unchanged' }
  | { kind: 'invalid' }
  | { kind: 'not_found' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

export type DeleteLiveSetOutcome =
  | { kind: 'deleted' }
  | { kind: 'not_found' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

/** Only the error name is logged: never a value, an exercise name or a label. */
function logFailure(error: unknown): void {
  console.warn('Live set edit failed:', error instanceof Error ? error.name : 'Error');
}

/**
 * Edits the value fields of one set of the active session. One read-write transaction reads the set
 * and its session fresh, validates the merged values with the checks logging uses, and writes only
 * the fields that differ. `loggedAt`, `index`, `exerciseId` and the ids are never written.
 */
export async function updateLiveSet(
  database: TrainingDb,
  setId: string,
  patch: SetPatch,
): Promise<UpdateLiveSetOutcome> {
  const tables = [database.sessions, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<UpdateLiveSetOutcome> => {
      const set = await database.sets.get(setId);
      if (!set) {
        return { kind: 'not_found' };
      }
      const session = await database.sessions.get(set.sessionId);
      if (!session) {
        return { kind: 'not_found' };
      }
      if (session.status !== 'active') {
        return { kind: 'not_active' };
      }
      const merged = {
        weightCentikg: patch.weightCentikg ?? set.weightCentikg,
        reps: patch.reps ?? set.reps,
        rirHalves: patch.rirHalves ?? set.rirHalves,
        kind: patch.kind ?? set.kind,
      };
      if (!isValidSetValues(merged)) {
        return { kind: 'invalid' };
      }
      const changed = changedSetFields(set, merged);
      if (Object.keys(changed).length === 0) {
        return { kind: 'unchanged' };
      }
      await database.sets.update(setId, changed);
      return { kind: 'updated' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/**
 * Deletes one set of the active session and renumbers the card's remaining sets 0..n-1, writing
 * only the index of the rows that move. Unlike the history delete it never deletes the session or
 * a card and never writes `endedAt`: an active session with no sets is normal (Finish discards it).
 */
export async function deleteLiveSet(
  database: TrainingDb,
  setId: string,
): Promise<DeleteLiveSetOutcome> {
  const tables = [database.sessions, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<DeleteLiveSetOutcome> => {
      const set = await database.sets.get(setId);
      if (!set) {
        return { kind: 'not_found' };
      }
      const session = await database.sessions.get(set.sessionId);
      if (!session) {
        return { kind: 'not_found' };
      }
      if (session.status !== 'active') {
        return { kind: 'not_active' };
      }
      await database.sets.delete(setId);
      const cardSets = await database.sets
        .where('sessionExerciseId')
        .equals(set.sessionExerciseId)
        .toArray();
      for (const change of renumberedSets(cardSets)) {
        await database.sets.update(change.id, { index: change.index });
      }
      return { kind: 'deleted' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

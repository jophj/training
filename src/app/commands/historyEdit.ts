import type { SetEntry, TrainingDb } from '../../db/schema';
import { isValidSetValues } from '../../domain/session/sets';

/** The fields of a past set the history editor may change. Time, index and ids never change. */
export type SetPatch = Partial<Pick<SetEntry, 'weightCentikg' | 'reps' | 'rirHalves' | 'kind'>>;

export type UpdateSetOutcome =
  | { kind: 'updated' }
  | { kind: 'unchanged' }
  | { kind: 'invalid' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

/** Only the error name is logged: never a value, an exercise name or a label. */
function logFailure(error: unknown): void {
  console.warn('History edit failed:', error instanceof Error ? error.name : 'Error');
}

/**
 * Edits the value fields of one set of a finished session (HIST-02, D-26). One read-write
 * transaction reads the set and its session fresh, refuses the live session, validates the merged
 * values with the checks logging uses, and writes only the fields that differ. `loggedAt`, `index`,
 * `exerciseId` and the ids are never written: "last time" walks `[exerciseId+loggedAt]`, so a
 * stamp change would silently reorder history (D-11).
 */
export async function updateSet(
  database: TrainingDb,
  setId: string,
  patch: SetPatch,
): Promise<UpdateSetOutcome> {
  const tables = [database.sessions, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<UpdateSetOutcome> => {
      const set = await database.sets.get(setId);
      if (!set) {
        return { kind: 'not_found' };
      }
      const session = await database.sessions.get(set.sessionId);
      if (!session) {
        return { kind: 'not_found' };
      }
      if (session.status === 'active') {
        return { kind: 'session_active' };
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
      const changed: SetPatch = {};
      if (merged.weightCentikg !== set.weightCentikg) changed.weightCentikg = merged.weightCentikg;
      if (merged.reps !== set.reps) changed.reps = merged.reps;
      if (merged.rirHalves !== set.rirHalves) changed.rirHalves = merged.rirHalves;
      if (merged.kind !== set.kind) changed.kind = merged.kind;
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

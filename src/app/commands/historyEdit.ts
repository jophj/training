import type { SetKind, TrainingDb } from '../../db/schema';
import type { SetPatch } from '../../domain/history/invariants';
import { isValidSetValues } from '../../domain/session/sets';

export type { SetPatch };

export type UpdateSetOutcome =
  | { kind: 'updated' }
  | { kind: 'unchanged' }
  | { kind: 'invalid' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type AddSetInput = {
  /** Minted when the sheet opens, so a double tap or a retry cannot write twice. */
  id: string;
  sessionExerciseId: string;
  weightCentikg: number;
  reps: number;
  rirHalves: number;
  kind: SetKind;
};

export type AddSetOutcome =
  | { kind: 'added'; index: number }
  | { kind: 'invalid' }
  | { kind: 'duplicate' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type DeleteSetOutcome =
  | { kind: 'deleted' }
  | { kind: 'session_deleted' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type ChangeExerciseOutcome =
  | { kind: 'changed' }
  | { kind: 'unchanged' }
  | { kind: 'already_in_session' }
  | { kind: 'exercise_not_found' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type DeleteCardOutcome =
  | { kind: 'deleted' }
  | { kind: 'session_deleted' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type RenameOutcome =
  | { kind: 'renamed'; label: string }
  | { kind: 'unchanged' }
  | { kind: 'invalid_label' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export type DeleteSessionOutcome =
  | { kind: 'deleted' }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'failed' };

export async function addSetToPastSession(
  _database: TrainingDb,
  _input: AddSetInput,
): Promise<AddSetOutcome> {
  throw new Error('not implemented');
}

export async function deleteSet(_database: TrainingDb, _setId: string): Promise<DeleteSetOutcome> {
  throw new Error('not implemented');
}

export async function changeSessionExerciseExercise(
  _database: TrainingDb,
  _sessionExerciseId: string,
  _exerciseId: string,
): Promise<ChangeExerciseOutcome> {
  throw new Error('not implemented');
}

export async function deleteSessionExercise(
  _database: TrainingDb,
  _sessionExerciseId: string,
): Promise<DeleteCardOutcome> {
  throw new Error('not implemented');
}

export async function renameSessionLabel(
  _database: TrainingDb,
  _sessionId: string,
  _label: string,
): Promise<RenameOutcome> {
  throw new Error('not implemented');
}

export async function deleteSession(
  _database: TrainingDb,
  _sessionId: string,
): Promise<DeleteSessionOutcome> {
  throw new Error('not implemented');
}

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

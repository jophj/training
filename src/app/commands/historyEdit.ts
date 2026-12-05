import { newestWithKey } from '../../db/labelRepo';
import type { Session, SetKind, TrainingDb } from '../../db/schema';
import {
  changedSetFields,
  pastSetStamp,
  renumberedOrders,
  renumberedSets,
  type SetPatch,
} from '../../domain/history/invariants';
import { cleanLabel, normalizeKey } from '../../domain/keys';
import { finishEndedAt } from '../../domain/session/lifecycle';
import { sessionDurationSeconds } from '../../domain/session/sessionClock';
import { isValidSetValues, nextSetIndex } from '../../domain/session/sets';

export type { SetPatch };

// History edits (HIST-02, D-26). Every command refuses the live session (`session_active`) before
// any write, reads fresh inside one read-write transaction with an explicit table list, returns
// `not_found` for a row that is gone, and logs only the error name on failure.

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

/** Only the error name is logged: never a value, an exercise name or a label. */
function logFailure(error: unknown): void {
  console.warn('History edit failed:', error instanceof Error ? error.name : 'Error');
}

type Gate = { ok: true; session: Session } | { ok: false; kind: 'not_found' | 'session_active' };

/** The session an edit targets: missing is `not_found`, the live session is `session_active`. */
async function editableSession(database: TrainingDb, sessionId: string): Promise<Gate> {
  const session = await database.sessions.get(sessionId);
  if (!session) {
    return { ok: false, kind: 'not_found' };
  }
  if (session.status === 'active') {
    return { ok: false, kind: 'session_active' };
  }
  return { ok: true, session };
}

/**
 * Brings a session's `endedAt` and `durationSeconds` back in line with its sets after a set was
 * added or removed: the last logged set, never the moment of the edit (D-12). Both are written
 * together, and only when either differs (which also repairs a missing or stale duration).
 */
async function syncEndedAt(database: TrainingDb, session: Session): Promise<void> {
  const sets = await database.sets.where('sessionId').equals(session.id).toArray();
  const endedAt = finishEndedAt(sets);
  if (endedAt === null) return;
  const durationSeconds = sessionDurationSeconds(session.startedAt, endedAt);
  if (endedAt !== session.endedAt || durationSeconds !== session.durationSeconds) {
    await database.sessions.update(session.id, { endedAt, durationSeconds });
  }
}

/** Deletes a session with its sets and cards. Nothing else points at a session row. */
async function removeSessionRows(database: TrainingDb, sessionId: string): Promise<void> {
  await database.sets.where('sessionId').equals(sessionId).delete();
  await database.sessionExercises.where('sessionId').equals(sessionId).delete();
  await database.sessions.delete(sessionId);
}

/**
 * Edits the value fields of one set of a finished session. One read-write transaction reads the
 * set and its session fresh, validates the merged values with the checks logging uses, and writes
 * only the fields that differ. `loggedAt`, `index`, `exerciseId` and the ids are never written:
 * "last time" walks `[exerciseId+loggedAt]`, so a stamp change would silently reorder history
 * (D-11).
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
      const gate = await editableSession(database, set.sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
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
 * Adds a set to a card of a finished session (D-11, D-12). It takes the next index of the card and
 * the `loggedAt` of the card's highest-index set (the session start for an empty card), never the
 * current time, so the session it joins does not become "last time" by being edited. `endedAt` is
 * recomputed from all the session's sets.
 */
export async function addSetToPastSession(
  database: TrainingDb,
  input: AddSetInput,
): Promise<AddSetOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<AddSetOutcome> => {
      const card = await database.sessionExercises.get(input.sessionExerciseId);
      if (!card) {
        return { kind: 'not_found' };
      }
      const gate = await editableSession(database, card.sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      if (await database.sets.get(input.id)) {
        return { kind: 'duplicate' };
      }
      if (!isValidSetValues(input)) {
        return { kind: 'invalid' };
      }
      const cardSets = await database.sets.where('sessionExerciseId').equals(card.id).toArray();
      const index = nextSetIndex(cardSets);
      await database.sets.add({
        id: input.id,
        sessionId: card.sessionId,
        sessionExerciseId: card.id,
        exerciseId: card.exerciseId,
        index,
        weightCentikg: input.weightCentikg,
        reps: input.reps,
        rirHalves: input.rirHalves,
        kind: input.kind,
        loggedAt: pastSetStamp(cardSets, gate.session.startedAt),
      });
      await syncEndedAt(database, gate.session);
      return { kind: 'added', index };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/**
 * Deletes one set and renumbers the card's remaining sets 0..n-1 (D-13), then recomputes `endedAt`.
 * Deleting the only set of the session deletes the session with its cards (D-15).
 */
export async function deleteSet(database: TrainingDb, setId: string): Promise<DeleteSetOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<DeleteSetOutcome> => {
      const set = await database.sets.get(setId);
      if (!set) {
        return { kind: 'not_found' };
      }
      const gate = await editableSession(database, set.sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      const sessionSets = await database.sets.where('sessionId').equals(set.sessionId).toArray();
      const remaining = sessionSets.filter((entry) => entry.id !== setId);
      if (remaining.length === 0) {
        await removeSessionRows(database, set.sessionId);
        return { kind: 'session_deleted' };
      }
      await database.sets.delete(setId);
      const cardRemaining = remaining.filter(
        (entry) => entry.sessionExerciseId === set.sessionExerciseId,
      );
      for (const change of renumberedSets(cardRemaining)) {
        await database.sets.update(change.id, { index: change.index });
      }
      await syncEndedAt(database, gate.session);
      return { kind: 'deleted' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/**
 * Points a card of a finished session at another exercise (D-14): the card and every set on it get
 * the new `exerciseId` in one transaction, `slotId` and `swappedFromExerciseId` stay as they are.
 */
export async function changeSessionExerciseExercise(
  database: TrainingDb,
  sessionExerciseId: string,
  exerciseId: string,
): Promise<ChangeExerciseOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets, database.exercises];
  try {
    return await database.transaction('rw', tables, async (): Promise<ChangeExerciseOutcome> => {
      const card = await database.sessionExercises.get(sessionExerciseId);
      if (!card) {
        return { kind: 'not_found' };
      }
      const gate = await editableSession(database, card.sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      if (card.exerciseId === exerciseId) {
        return { kind: 'unchanged' };
      }
      const cards = await database.sessionExercises
        .where('sessionId')
        .equals(card.sessionId)
        .toArray();
      if (cards.some((entry) => entry.exerciseId === exerciseId)) {
        return { kind: 'already_in_session' };
      }
      if (!(await database.exercises.get(exerciseId))) {
        return { kind: 'exercise_not_found' };
      }
      await database.sessionExercises.update(card.id, { exerciseId });
      await database.sets.where('sessionExerciseId').equals(card.id).modify({ exerciseId });
      return { kind: 'changed' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/**
 * Deletes a card and its sets and renumbers the remaining cards' `order` 0..n-1. When the card's
 * sets were every set of the session the session goes too (D-15); a card with no sets never
 * deletes the session. Otherwise `endedAt` is recomputed.
 */
export async function deleteSessionExercise(
  database: TrainingDb,
  sessionExerciseId: string,
): Promise<DeleteCardOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<DeleteCardOutcome> => {
      const card = await database.sessionExercises.get(sessionExerciseId);
      if (!card) {
        return { kind: 'not_found' };
      }
      const gate = await editableSession(database, card.sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      const cardSets = database.sets.where('sessionExerciseId').equals(card.id);
      const removedSets = await cardSets.count();
      await cardSets.delete();
      await database.sessionExercises.delete(card.id);

      if (removedSets > 0) {
        const left = await database.sets.where('sessionId').equals(card.sessionId).count();
        if (left === 0) {
          await removeSessionRows(database, card.sessionId);
          return { kind: 'session_deleted' };
        }
      }
      const rest = await database.sessionExercises
        .where('sessionId')
        .equals(card.sessionId)
        .toArray();
      for (const change of renumberedOrders(rest)) {
        await database.sessionExercises.update(change.id, { order: change.order });
      }
      if (removedSets > 0) {
        await syncEndedAt(database, gate.session);
      }
      return { kind: 'deleted' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/**
 * Renames a finished session (D-23). The label is cleaned, an empty one is refused, and a label
 * whose key matches the newest OTHER session shows that session's casing, so the session being
 * renamed never decides its own casing.
 */
export async function renameSessionLabel(
  database: TrainingDb,
  sessionId: string,
  label: string,
): Promise<RenameOutcome> {
  const tables = [database.sessions];
  try {
    return await database.transaction('rw', tables, async (): Promise<RenameOutcome> => {
      const gate = await editableSession(database, sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      const cleaned = cleanLabel(label);
      if (cleaned === '') {
        return { kind: 'invalid_label' };
      }
      const labelKey = normalizeKey(cleaned);
      const earlier = await newestWithKey(database, labelKey, sessionId);
      const finalLabel = earlier?.label ?? cleaned;
      if (finalLabel === gate.session.label && labelKey === gate.session.labelKey) {
        return { kind: 'unchanged' };
      }
      await database.sessions.update(sessionId, { label: finalLabel, labelKey });
      return { kind: 'renamed', label: finalLabel };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

/** Deletes a finished session with its sets and cards in one transaction. */
export async function deleteSession(
  database: TrainingDb,
  sessionId: string,
): Promise<DeleteSessionOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<DeleteSessionOutcome> => {
      const gate = await editableSession(database, sessionId);
      if (!gate.ok) {
        return { kind: gate.kind };
      }
      await removeSessionRows(database, sessionId);
      return { kind: 'deleted' };
    });
  } catch (error) {
    logFailure(error);
    return { kind: 'failed' };
  }
}

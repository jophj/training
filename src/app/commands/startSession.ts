import Dexie from 'dexie';
import type { Session, TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { cleanLabel, normalizeKey } from '../../domain/keys';
import { localDay } from '../../domain/time';

export type StartOutcome =
  | { kind: 'started'; sessionId: string }
  | { kind: 'already_active'; sessionId: string }
  | { kind: 'invalid_label' }
  | { kind: 'exercise_not_found' }
  | { kind: 'failed' };

/** The newest earlier session (startedAt, then id) that has this labelKey. */
async function newestWithKey(database: TrainingDb, labelKey: string): Promise<Session | undefined> {
  const matches = await database.sessions
    .where('[labelKey+startedAt]')
    .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
    .toArray();
  let newest: Session | undefined;
  for (const candidate of matches) {
    if (
      newest === undefined ||
      candidate.startedAt > newest.startedAt ||
      (candidate.startedAt === newest.startedAt && candidate.id > newest.id)
    ) {
      newest = candidate;
    }
  }
  return newest;
}

export interface StartInput {
  label: string;
  exerciseId: string;
}

/**
 * Starts an improvised session whose first card is `exerciseId`. One read-write transaction
 * refuses a second active session (it returns the existing id so the UI resumes it) and writes
 * the session and its first exercise together, so a double tap or a second tab cannot leave two
 * active sessions. An empty label is refused before anything is written.
 */
export async function startSession(
  database: TrainingDb,
  input: StartInput,
  now: () => number = Date.now,
): Promise<StartOutcome> {
  const label = cleanLabel(input.label);
  if (label === '') {
    return { kind: 'invalid_label' };
  }

  const tables = [database.sessions, database.sessionExercises, database.exercises];
  try {
    return await database.transaction('rw', tables, async (): Promise<StartOutcome> => {
      const active = await database.sessions.where('status').equals('active').first();
      if (active) {
        return { kind: 'already_active', sessionId: active.id };
      }
      if (!(await database.exercises.get(input.exerciseId))) {
        return { kind: 'exercise_not_found' };
      }

      // A label that matches an earlier session by key shows that session's casing.
      const labelKey = normalizeKey(label);
      const earlier = await newestWithKey(database, labelKey);
      const startedAt = now();
      const sessionId = newId();
      await database.sessions.add({
        id: sessionId,
        label: earlier?.label ?? label,
        labelKey,
        status: 'active',
        startedAt,
        endedAt: null,
        localDate: localDay(new Date(startedAt)),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        sourceTemplateId: null,
        baseSlots: null,
        baseTemplateUpdatedAt: null,
      });
      await database.sessionExercises.add({
        id: newId(),
        sessionId,
        exerciseId: input.exerciseId,
        order: 0,
        slotId: null,
        swappedFromExerciseId: null,
      });
      return { kind: 'started', sessionId };
    });
  } catch (error) {
    // Only the error name is logged: never a label, an exercise name or a value.
    console.warn('Session could not be started:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

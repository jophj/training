import { newestWithKey } from '../../db/labelRepo';
import type { TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { cleanLabel, normalizeKey } from '../../domain/keys';
import { localDay } from '../../domain/time';

export type StartOutcome =
  | { kind: 'started'; sessionId: string }
  | { kind: 'already_active'; sessionId: string }
  | { kind: 'exercise_not_found' }
  | { kind: 'failed' };

export interface StartInput {
  label?: string;
  exerciseId?: string;
}

/**
 * Starts an improvised session. An empty or missing label starts an unlabeled session (label ''
 * and labelKey ''), and no `exerciseId` starts an empty session that exercises are added to from
 * the live screen; with an `exerciseId` that exercise is the first card. One read-write
 * transaction refuses a second active session (it returns the existing id so the UI resumes it)
 * and writes the session and its first exercise together, so a double tap or a second tab cannot
 * leave two active sessions.
 */
export async function startSession(
  database: TrainingDb,
  input: StartInput = {},
  now: () => number = Date.now,
): Promise<StartOutcome> {
  const label = cleanLabel(input.label ?? '');
  const { exerciseId } = input;

  const tables = [database.sessions, database.sessionExercises, database.exercises];
  try {
    return await database.transaction('rw', tables, async (): Promise<StartOutcome> => {
      const active = await database.sessions.where('status').equals('active').first();
      if (active) {
        return { kind: 'already_active', sessionId: active.id };
      }
      if (exerciseId !== undefined && !(await database.exercises.get(exerciseId))) {
        return { kind: 'exercise_not_found' };
      }

      // A label that matches an earlier session by key shows that session's casing. An
      // unlabeled session ('') adopts nothing.
      const labelKey = normalizeKey(label);
      const earlier = label === '' ? undefined : await newestWithKey(database, labelKey);
      const startedAt = now();
      const sessionId = newId();
      await database.sessions.add({
        id: sessionId,
        label: earlier?.label ?? label,
        labelKey,
        status: 'active',
        startedAt,
        endedAt: null,
        durationSeconds: null,
        localDate: localDay(new Date(startedAt)),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        sourceTemplateId: null,
        baseSlots: null,
        baseTemplateUpdatedAt: null,
      });
      if (exerciseId !== undefined) {
        await database.sessionExercises.add({
          id: newId(),
          sessionId,
          exerciseId,
          order: 0,
          slotId: null,
          swappedFromExerciseId: null,
        });
      }
      return { kind: 'started', sessionId };
    });
  } catch (error) {
    // Only the error name is logged: never a label, an exercise name or a value.
    console.warn('Session could not be started:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

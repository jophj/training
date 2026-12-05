import { newestWithKey } from '../../db/labelRepo';
import type { TemplateSlot, TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { localDay } from '../../domain/time';

export type StartFromTemplateOutcome =
  | { kind: 'started'; sessionId: string }
  | { kind: 'already_active'; sessionId: string }
  | { kind: 'not_found' }
  | { kind: 'empty' }
  | { kind: 'failed' };

/**
 * Starts a session from a saved workout (SESS-03, D-20). One read-write transaction refuses a
 * second active session, then writes the session and one card per slot in saved order, so a double
 * tap or a second tab cannot leave two active sessions or a session without its cards.
 *
 * The session copies the workout's label (taking the casing of the newest session with that label
 * key, as startSession does), records `sourceTemplateId`, a copy of the slots it was built from
 * (`baseSlots`) and the workout's `updatedAt`; Finish later diffs the cards against those slots.
 * A later slot that repeats an exercise (a crafted or imported workout) is skipped, and a slot whose
 * exercise row is missing still gets its card (shown as Unknown exercise).
 */
export async function startFromTemplate(
  database: TrainingDb,
  templateId: string,
  now: () => number = Date.now,
): Promise<StartFromTemplateOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.templates];
  try {
    return await database.transaction('rw', tables, async (): Promise<StartFromTemplateOutcome> => {
      const active = await database.sessions.where('status').equals('active').first();
      if (active) {
        return { kind: 'already_active', sessionId: active.id };
      }
      const template = await database.templates.get(templateId);
      if (!template) {
        return { kind: 'not_found' };
      }

      const seen = new Set<string>();
      const kept: TemplateSlot[] = [];
      for (const slot of template.slots) {
        if (seen.has(slot.exerciseId)) {
          continue;
        }
        seen.add(slot.exerciseId);
        kept.push({ slotId: slot.slotId, exerciseId: slot.exerciseId });
      }
      if (kept.length === 0) {
        return { kind: 'empty' };
      }

      const earlier = await newestWithKey(database, template.labelKey);
      const startedAt = now();
      const sessionId = newId();
      await database.sessions.add({
        id: sessionId,
        label: earlier?.label ?? template.label,
        labelKey: template.labelKey,
        status: 'active',
        startedAt,
        endedAt: null,
        durationSeconds: null,
        localDate: localDay(new Date(startedAt)),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        sourceTemplateId: template.id,
        baseSlots: kept.map((slot) => ({ ...slot })),
        baseTemplateUpdatedAt: template.updatedAt,
      });
      await database.sessionExercises.bulkAdd(
        kept.map((slot, index) => ({
          id: newId(),
          sessionId,
          exerciseId: slot.exerciseId,
          order: index,
          slotId: slot.slotId,
          swappedFromExerciseId: null,
        })),
      );
      return { kind: 'started', sessionId };
    });
  } catch (error) {
    // Only the error name is logged: never a workout name, a label or an exercise id.
    console.warn(
      'Session could not be started from a workout:',
      error instanceof Error ? error.name : 'Error',
    );
    return { kind: 'failed' };
  }
}

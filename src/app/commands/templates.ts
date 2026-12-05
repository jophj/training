import { newestWithKey } from '../../db/labelRepo';
import type { TemplateSlot, TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { cleanLabel, normalizeKey } from '../../domain/keys';

export type CreateTemplateOutcome =
  | { kind: 'created'; templateId: string }
  | { kind: 'invalid_name' }
  | { kind: 'invalid_label' }
  | { kind: 'no_exercises' }
  | { kind: 'duplicate_exercise' }
  | { kind: 'exercise_not_found' }
  | { kind: 'failed' };

export interface CreateTemplateInput {
  name: string;
  label: string;
  exerciseIds: readonly string[];
}

/** The error's name only: never a workout name, a label or an exercise id goes to the console. */
function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'Error';
}

/**
 * Writes one saved workout. The name and the label are cleaned like a session label (NFKC, trimmed,
 * collapsed, cut at 40 code points); an empty name, an empty label, no exercises or a repeated
 * exercise is refused before anything is written (D-05). One read-write transaction checks that
 * every exercise row exists, then writes the row with a fresh ULID for the workout and for each slot.
 */
export async function createTemplate(
  database: TrainingDb,
  input: CreateTemplateInput,
  now: () => number = Date.now,
): Promise<CreateTemplateOutcome> {
  const name = cleanLabel(input.name);
  if (name === '') return { kind: 'invalid_name' };
  const label = cleanLabel(input.label);
  if (label === '') return { kind: 'invalid_label' };
  if (input.exerciseIds.length === 0) return { kind: 'no_exercises' };
  if (new Set(input.exerciseIds).size !== input.exerciseIds.length) {
    return { kind: 'duplicate_exercise' };
  }

  try {
    return await database.transaction(
      'rw',
      [database.templates, database.exercises],
      async (): Promise<CreateTemplateOutcome> => {
        const rows = await database.exercises.bulkGet([...input.exerciseIds]);
        if (rows.some((row) => row === undefined)) return { kind: 'exercise_not_found' };

        const stamp = now();
        const templateId = newId();
        await database.templates.add({
          id: templateId,
          name,
          label,
          labelKey: normalizeKey(label),
          slots: input.exerciseIds.map((exerciseId) => ({ slotId: newId(), exerciseId })),
          createdAt: stamp,
          updatedAt: stamp,
        });
        return { kind: 'created', templateId };
      },
    );
  } catch (error) {
    console.warn('Workout could not be saved:', errorName(error));
    return { kind: 'failed' };
  }
}

/** One slot as the editor holds it: `slotId` is null for a row the stored workout does not have. */
export type TemplateDraftSlot = { slotId: string | null; exerciseId: string };

export interface UpdateTemplateInput {
  name: string;
  label: string;
  slots: readonly TemplateDraftSlot[];
}

export type UpdateTemplateOutcome =
  | Exclude<CreateTemplateOutcome, { kind: 'created' }>
  | { kind: 'updated' }
  | { kind: 'unchanged' }
  | { kind: 'not_found' };

/**
 * Rewrites a saved workout from the editor's draft. Everything is built from a fresh read inside
 * one transaction, never from the editor's cached row: a draft slotId the stored row does not
 * hold (or one repeated in the draft) gets a new ULID, a kept slot keeps its stored slotId through
 * edits and moves, and renaming never touches the label. Nothing is written when name, label and
 * the ordered slots are all unchanged; otherwise updatedAt moves strictly forward.
 */
export async function updateTemplate(
  database: TrainingDb,
  templateId: string,
  input: UpdateTemplateInput,
  now: () => number = Date.now,
): Promise<UpdateTemplateOutcome> {
  const name = cleanLabel(input.name);
  if (name === '') return { kind: 'invalid_name' };
  const label = cleanLabel(input.label);
  if (label === '') return { kind: 'invalid_label' };
  if (input.slots.length === 0) return { kind: 'no_exercises' };
  const exerciseIds = input.slots.map((slot) => slot.exerciseId);
  if (new Set(exerciseIds).size !== exerciseIds.length) return { kind: 'duplicate_exercise' };

  try {
    return await database.transaction(
      'rw',
      [database.templates, database.exercises],
      async (): Promise<UpdateTemplateOutcome> => {
        const stored = await database.templates.get(templateId);
        if (!stored) return { kind: 'not_found' };

        // A stored workout may hold an exercise the device no longer has (an import): only an
        // exercise the stored row did not already hold has to exist.
        const held = new Set(stored.slots.map((slot) => slot.exerciseId));
        const added = exerciseIds.filter((id) => !held.has(id));
        const rows = await database.exercises.bulkGet(added);
        if (rows.some((row) => row === undefined)) return { kind: 'exercise_not_found' };

        const storedSlotIds = new Set(stored.slots.map((slot) => slot.slotId));
        const used = new Set<string>();
        const slots = input.slots.map((slot) => {
          const keep =
            slot.slotId !== null && storedSlotIds.has(slot.slotId) && !used.has(slot.slotId);
          const slotId = keep && slot.slotId !== null ? slot.slotId : newId();
          used.add(slotId);
          return { slotId, exerciseId: slot.exerciseId };
        });

        const unchanged =
          name === stored.name &&
          label === stored.label &&
          slots.length === stored.slots.length &&
          slots.every(
            (slot, index) =>
              slot.slotId === stored.slots[index]?.slotId &&
              slot.exerciseId === stored.slots[index]?.exerciseId,
          );
        if (unchanged) return { kind: 'unchanged' };

        await database.templates.update(templateId, {
          name,
          label,
          labelKey: normalizeKey(label),
          slots,
          // The editor and a running session compare updatedAt, so it must move on a fast clock too.
          updatedAt: Math.max(now(), stored.updatedAt + 1),
        });
        return { kind: 'updated' };
      },
    );
  } catch (error) {
    console.warn('Workout could not be updated:', errorName(error));
    return { kind: 'failed' };
  }
}

export type DeleteTemplateOutcome =
  | { kind: 'deleted' }
  | { kind: 'not_found' }
  | { kind: 'failed' };

/**
 * Deletes a saved workout (D-04). Sessions are never touched: one that came from it keeps its
 * sourceTemplateId, which then points at nothing.
 */
export async function deleteTemplate(
  database: TrainingDb,
  templateId: string,
): Promise<DeleteTemplateOutcome> {
  try {
    return await database.transaction(
      'rw',
      [database.templates],
      async (): Promise<DeleteTemplateOutcome> => {
        if (!(await database.templates.get(templateId))) return { kind: 'not_found' };
        await database.templates.delete(templateId);
        return { kind: 'deleted' };
      },
    );
  } catch (error) {
    console.warn('Workout could not be deleted:', errorName(error));
    return { kind: 'failed' };
  }
}

export type SaveSessionAsTemplateOutcome =
  | { kind: 'created'; templateId: string }
  | { kind: 'not_found' }
  | { kind: 'session_active' }
  | { kind: 'invalid_name' }
  | { kind: 'no_exercises' }
  | { kind: 'failed' };

/**
 * Saves a finished session as a workout (D-38): every card in order, zero-set cards included, a
 * repeated exercise kept once, fresh slotIds, the label and its key copied from the session. An
 * unlabeled session (labelKey '') has no label to copy: the workout name becomes the label of the
 * new workout and of that session (written in the same transaction, with the casing of an earlier
 * session of that key), so the next session started from the workout compares against it. An
 * active session is refused: its cards are still changing.
 */
export async function saveSessionAsTemplate(
  database: TrainingDb,
  sessionId: string,
  name: string,
  now: () => number = Date.now,
): Promise<SaveSessionAsTemplateOutcome> {
  const cleanName = cleanLabel(name);
  if (cleanName === '') return { kind: 'invalid_name' };

  try {
    return await database.transaction(
      'rw',
      [database.sessions, database.sessionExercises, database.templates],
      async (): Promise<SaveSessionAsTemplateOutcome> => {
        const session = await database.sessions.get(sessionId);
        if (!session) return { kind: 'not_found' };
        if (session.status === 'active') return { kind: 'session_active' };

        const cards = await database.sessionExercises
          .where('sessionId')
          .equals(sessionId)
          .toArray();
        cards.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        const seen = new Set<string>();
        const slots: TemplateSlot[] = [];
        for (const card of cards) {
          if (seen.has(card.exerciseId)) continue;
          seen.add(card.exerciseId);
          slots.push({ slotId: newId(), exerciseId: card.exerciseId });
        }
        if (slots.length === 0) return { kind: 'no_exercises' };

        let { label, labelKey } = session;
        if (labelKey === '') {
          labelKey = normalizeKey(cleanName);
          label = (await newestWithKey(database, labelKey, sessionId))?.label ?? cleanName;
          await database.sessions.update(sessionId, { label, labelKey });
        }

        const stamp = now();
        const templateId = newId();
        await database.templates.add({
          id: templateId,
          name: cleanName,
          label,
          labelKey,
          slots,
          createdAt: stamp,
          updatedAt: stamp,
        });
        return { kind: 'created', templateId };
      },
    );
  } catch (error) {
    console.warn('Workout could not be saved:', errorName(error));
    return { kind: 'failed' };
  }
}

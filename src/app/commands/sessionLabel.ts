import { newestWithKey } from '../../db/labelRepo';
import type { TrainingDb } from '../../db/schema';
import { cleanLabel, normalizeKey } from '../../domain/keys';

export type SessionLabelOutcome =
  | { kind: 'labelled'; label: string }
  | { kind: 'unchanged' }
  | { kind: 'not_found' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

/**
 * Sets, changes or clears the label of the ACTIVE session in one read-write transaction. An empty
 * label clears it (the session becomes unlabeled: label '' and labelKey ''). A typed label takes
 * the casing of the newest other session with the same key. A finished session is refused: those
 * are renamed from History (`renameSessionLabel`). Writing the stored value again changes nothing.
 */
export async function setSessionLabel(
  database: TrainingDb,
  sessionId: string,
  label: string,
): Promise<SessionLabelOutcome> {
  try {
    return await database.transaction(
      'rw',
      [database.sessions],
      async (): Promise<SessionLabelOutcome> => {
        const session = await database.sessions.get(sessionId);
        if (session === undefined) {
          return { kind: 'not_found' };
        }
        if (session.status !== 'active') {
          return { kind: 'not_active' };
        }
        const cleaned = cleanLabel(label);
        const labelKey = normalizeKey(cleaned);
        const earlier =
          cleaned === '' ? undefined : await newestWithKey(database, labelKey, sessionId);
        const finalLabel = earlier?.label ?? cleaned;
        if (finalLabel === session.label && labelKey === session.labelKey) {
          return { kind: 'unchanged' };
        }
        await database.sessions.update(sessionId, { label: finalLabel, labelKey });
        return { kind: 'labelled', label: finalLabel };
      },
    );
  } catch (error) {
    // Only the error name is logged: never a label.
    console.warn(
      'Session label could not be saved:',
      error instanceof Error ? error.name : 'Error',
    );
    return { kind: 'failed' };
  }
}

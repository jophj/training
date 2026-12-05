import Dexie from 'dexie';
import type { Session, TrainingDb } from './schema';

/**
 * The newest session (startedAt, then id) that has this labelKey, optionally leaving one session
 * out (a rename must not adopt the casing of the row it is renaming). Runs inside the caller's
 * transaction when there is one. Undefined when no session qualifies.
 */
export async function newestWithKey(
  database: TrainingDb,
  labelKey: string,
  excludeSessionId?: string,
): Promise<Session | undefined> {
  // '' marks an unlabeled session. It is not a label, so it never lends its casing.
  if (labelKey === '') {
    return undefined;
  }
  const matches = await database.sessions
    .where('[labelKey+startedAt]')
    .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
    .toArray();
  let newest: Session | undefined;
  for (const candidate of matches) {
    if (candidate.id === excludeSessionId) {
      continue;
    }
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

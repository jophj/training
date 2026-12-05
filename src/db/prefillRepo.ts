import Dexie from 'dexie';
import type { SetEntry, TrainingDb } from './schema';

/**
 * The sets of an exercise in the newest finished session that contains it, in set order (LOG-02
 * "last time"). `excludeSessionId` (the active session) and any other session that is not finished
 * are skipped. Empty when the exercise has never been done.
 *
 * Walks the exercise's sets newest first through `[exerciseId+loggedAt]`; the first set whose
 * session is finished names the card to load. One exercise has at most a few thousand sets, and
 * each session's status is looked up once.
 */
export async function lastTimeSets(
  database: TrainingDb,
  exerciseId: string,
  excludeSessionId: string,
): Promise<SetEntry[]> {
  const newestFirst = await database.sets
    .where('[exerciseId+loggedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .toArray();

  const finished = new Map<string, boolean>();
  for (const entry of newestFirst) {
    if (entry.sessionId === excludeSessionId) {
      continue;
    }
    let isFinished = finished.get(entry.sessionId);
    if (isFinished === undefined) {
      isFinished = (await database.sessions.get(entry.sessionId))?.status === 'finished';
      finished.set(entry.sessionId, isFinished);
    }
    if (!isFinished) {
      continue;
    }
    const sets = await database.sets
      .where('sessionExerciseId')
      .equals(entry.sessionExerciseId)
      .toArray();
    return sets.sort((a, b) => a.index - b.index);
  }
  return [];
}

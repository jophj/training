import Dexie from 'dexie';
import { loadBodyweights } from './comparisonRepo';
import type { Bodyweight, Exercise, Session, SetEntry, TrainingDb } from './schema';

/** Everything the exercise history page derives its figures from. */
export type ExerciseHistoryInput = {
  /** The exercise row now; undefined when it was deleted or never existed. */
  exercise: Exercise | undefined;
  /** The finished sessions that contain the exercise, with its sets in set order. Unsorted. */
  sessions: { session: Session; sets: SetEntry[] }[];
  bodyweights: Bodyweight[];
};

/**
 * Every set of one exercise, grouped by finished session (HIST-03). One plain range read through
 * `[exerciseId+loggedAt]` (no reverse, no filter, so Dexie takes the single `getAll` path), then
 * one `bulkGet` of the distinct sessions. A set whose session row is missing, and any set of an
 * active session, is dropped. Read-only. Throws on Dexie errors; callers catch.
 */
export async function loadExerciseHistory(
  database: TrainingDb,
  exerciseId: string,
): Promise<ExerciseHistoryInput> {
  return database.transaction(
    'r',
    [database.sets, database.sessions, database.exercises, database.bodyweights],
    async () => {
      const sets = await database.sets
        .where('[exerciseId+loggedAt]')
        .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
        .toArray();
      const sessionIds = [...new Set(sets.map((entry) => entry.sessionId))];
      const rows = await database.sessions.bulkGet(sessionIds);

      const setsBySession = new Map<string, SetEntry[]>();
      for (const entry of sets) {
        const list = setsBySession.get(entry.sessionId);
        if (list) list.push(entry);
        else setsBySession.set(entry.sessionId, [entry]);
      }

      const sessions: ExerciseHistoryInput['sessions'] = [];
      for (const session of rows) {
        if (session === undefined || session.status !== 'finished') continue;
        const own = setsBySession.get(session.id) ?? [];
        sessions.push({ session, sets: own.sort((a, b) => a.index - b.index) });
      }

      const exercise = await database.exercises.get(exerciseId);
      const bodyweights = await loadBodyweights(database);
      return { exercise, sessions, bodyweights };
    },
  );
}

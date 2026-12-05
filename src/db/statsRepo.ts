import type { StatsInput } from '../domain/stats/statsBase';
import { isValidYmd, type YMD } from '../domain/stats/weeks';
import { loadBodyweights } from './comparisonRepo';
import type { Session, TrainingDb } from './schema';

// The read-only Stats loader (D-18). It runs inside one read transaction so every figure comes
// from one snapshot, writes nothing and requests no backup. Nothing computed is stored.

function isFinishedAndDated(session: Session): boolean {
  return session.status === 'finished' && isValidYmd(session.localDate);
}

/**
 * Finished sessions dated `from` or later, their sets and the lookups the folds need. The sets
 * come from one `sessionId` range read filtered by a Set of the wanted ids, never Dexie's
 * multi-key lookup, which is slow on a large id list (research Pitfall 2). Sessions whose
 * localDate is not a real calendar date (an imported file can hold anything) are left out here and
 * again in `prepareStats`. Throws on Dexie errors; the hook's querier catches.
 */
export async function loadStatsInput(database: TrainingDb, from: YMD): Promise<StatsInput> {
  const tables = [database.sessions, database.sets, database.exercises, database.bodyweights];
  return database.transaction('r', tables, async (): Promise<StatsInput> => {
    const sessions = (await database.sessions.where('localDate').aboveOrEqual(from).toArray())
      .filter(isFinishedAndDated)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    const firstId = sessions[0]?.id;
    const lastId = sessions[sessions.length - 1]?.id;
    let sets: StatsInput['sets'] = [];
    if (firstId !== undefined && lastId !== undefined) {
      const wanted = new Set(sessions.map((session) => session.id));
      sets = (
        await database.sets.where('sessionId').between(firstId, lastId, true, true).toArray()
      ).filter((entry) => wanted.has(entry.sessionId));
    }

    const exercises = await database.exercises.toArray();
    const bodyweights = await loadBodyweights(database);
    const first = await database.sessions.orderBy('localDate').filter(isFinishedAndDated).first();
    const last = await database.sessions
      .orderBy('localDate')
      .reverse()
      .filter(isFinishedAndDated)
      .first();
    const before = await database.sessions
      .where('localDate')
      .below(from)
      .reverse()
      .filter(isFinishedAndDated)
      .first();

    return {
      from,
      sessions,
      sets,
      exercises,
      bodyweights,
      firstFinishedDate: first?.localDate ?? null,
      latestFinishedDate: last?.localDate ?? null,
      lastFinishedBefore: before?.localDate ?? null,
    };
  });
}

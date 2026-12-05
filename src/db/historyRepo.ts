import { loadTypeLookup, type SessionFigures, sessionFigures } from '../domain/history/figures';
import { loadBodyweights } from './comparisonRepo';
import type { Session, SetEntry, TrainingDb } from './schema';

// History read models (04-04). Figures are computed on every read from the session's sets, never
// stored on a row, so a history edit changes every surface at once (D-24, D-33).

/** A session with the three figures every history surface shows for it. */
export type HistorySummary = { session: Session; figures: SessionFigures };

/**
 * Figures for each session, in input order. Reads once for all the sessions' sets, once for the
 * exercises they reference and once for the bodyweights, however many sessions are given. Throws
 * on Dexie errors; callers catch.
 */
export async function summarizeSessions(
  database: TrainingDb,
  sessions: readonly Session[],
): Promise<HistorySummary[]> {
  if (sessions.length === 0) {
    return [];
  }
  const ids = sessions.map((entry) => entry.id);
  const sets = await database.sets.where('sessionId').anyOf(ids).toArray();
  const setsBySession = new Map<string, SetEntry[]>();
  for (const entry of sets) {
    const group = setsBySession.get(entry.sessionId);
    if (group) group.push(entry);
    else setsBySession.set(entry.sessionId, [entry]);
  }
  const exerciseIds = [...new Set(sets.map((entry) => entry.exerciseId))];
  const loadTypeOf = loadTypeLookup(await database.exercises.bulkGet(exerciseIds));
  const bodyweights = await loadBodyweights(database);

  return sessions.map((session) => ({
    session,
    figures: sessionFigures({
      session,
      sets: setsBySession.get(session.id) ?? [],
      loadTypeOf,
      bodyweights,
    }),
  }));
}

/**
 * The newest finished session by `startedAt`, with its figures. Reverse index order breaks equal
 * `startedAt` values by the larger id, the same tie rule as the volume baseline. The active
 * session never counts. Null when no session is finished. Throws on Dexie errors; callers catch.
 */
export async function lastFinishedSession(database: TrainingDb): Promise<HistorySummary | null> {
  const newest = await database.sessions
    .orderBy('startedAt')
    .reverse()
    .filter((entry) => entry.status === 'finished')
    .first();
  if (newest === undefined) {
    return null;
  }
  const [summary] = await summarizeSessions(database, [newest]);
  return summary ?? null;
}

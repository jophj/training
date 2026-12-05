import {
  loadTypeLookup,
  type SessionFigures,
  sessionBodyweightCentikg,
  sessionFigures,
  volumeOf,
  workingSetCount,
} from '../domain/history/figures';
import { loadBodyweights } from './comparisonRepo';
import type { Session, SetEntry, TrainingDb } from './schema';
import { loadSessionView, type SessionView } from './sessionRepo';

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

/** One page of the history list: finished sessions newest first, and whether more exist. */
export type HistoryPage = { rows: HistorySummary[]; hasMore: boolean };

/**
 * The first `limit` finished sessions by `startedAt`, newest first, with their figures (D-25). One
 * extra row is read to tell whether more sessions exist, so the list never offers an empty "Show
 * more". Reverse index order breaks equal `startedAt` values by the larger id, the same tie rule as
 * `lastFinishedSession`. The active session never counts. Throws on Dexie errors; callers catch.
 */
export async function loadHistoryPage(database: TrainingDb, limit: number): Promise<HistoryPage> {
  const found = await database.sessions
    .orderBy('startedAt')
    .reverse()
    .filter((entry) => entry.status === 'finished')
    .limit(limit + 1)
    .toArray();
  return {
    rows: await summarizeSessions(database, found.slice(0, limit)),
    hasMore: found.length > limit,
  };
}

/** Everything the history detail shows for one session. */
export type SessionDetailData = {
  view: SessionView;
  figures: SessionFigures;
  /** Working-set count and volume of each card, by session exercise id. */
  cardFigures: Map<string, { workingSets: number; volumeCentikg: number }>;
  /** The saved workout the session started from; null when none, or when it no longer exists. */
  workoutName: string | null;
};

/**
 * One session with its cards and figures, read in one pass (04-07). Null when the session does not
 * exist. Card figures use the session's own bodyweight and each card's exercise load type, so a
 * card's volume adds up to the session's. Throws on Dexie errors; callers catch.
 */
export async function loadSessionDetail(
  database: TrainingDb,
  sessionId: string,
): Promise<SessionDetailData | null> {
  const view = await loadSessionView(database, sessionId);
  if (view === null) {
    return null;
  }
  const { session, cards } = view;
  const bodyweights = await loadBodyweights(database);
  const loadTypeOf = loadTypeLookup(cards.map((card) => card.exercise));
  const bodyweight = sessionBodyweightCentikg(session, bodyweights);
  const sets = cards.flatMap((card) => card.sets);
  const cardFigures = new Map<string, { workingSets: number; volumeCentikg: number }>();
  for (const card of cards) {
    cardFigures.set(card.sessionExercise.id, {
      workingSets: workingSetCount(card.sets),
      volumeCentikg: volumeOf(card.sets, loadTypeOf, bodyweight),
    });
  }
  const template =
    session.sourceTemplateId === null
      ? undefined
      : await database.templates.get(session.sourceTemplateId);
  return {
    view,
    figures: sessionFigures({ session, sets, loadTypeOf, bodyweights }),
    cardFigures,
    workoutName: template?.name ?? null,
  };
}

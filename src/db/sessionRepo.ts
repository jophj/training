import type { Exercise, Session, SessionExercise, SetEntry, TrainingDb } from './schema';

export type SessionCard = {
  sessionExercise: SessionExercise;
  /** Undefined when the exercise row is missing (for example an import without bundled rows). */
  exercise: Exercise | undefined;
  /** Ordered by set index. */
  sets: SetEntry[];
};

export type SessionView = {
  session: Session;
  /** Ordered by `order`. */
  cards: SessionCard[];
};

export function getActiveSession(database: TrainingDb): Promise<Session | undefined> {
  return database.sessions.where('status').equals('active').first();
}

/** Reads a session with its exercises and sets. Null when the session does not exist. */
export async function loadSessionView(
  database: TrainingDb,
  sessionId: string,
): Promise<SessionView | null> {
  const session = await database.sessions.get(sessionId);
  if (!session) {
    return null;
  }
  const sessionExercises = await database.sessionExercises
    .where('sessionId')
    .equals(sessionId)
    .sortBy('order');
  const sets = await database.sets.where('sessionId').equals(sessionId).toArray();
  const exerciseIds = [...new Set(sessionExercises.map((entry) => entry.exerciseId))];
  const exerciseRows = await database.exercises.bulkGet(exerciseIds);
  const exercises = new Map<string, Exercise>();
  for (const row of exerciseRows) {
    if (row) exercises.set(row.id, row);
  }

  const cards = sessionExercises.map((sessionExercise) => ({
    sessionExercise,
    exercise: exercises.get(sessionExercise.exerciseId),
    sets: sets
      .filter((entry) => entry.sessionExerciseId === sessionExercise.id)
      .sort((a, b) => a.index - b.index),
  }));
  return { session, cards };
}

export async function loadActiveSessionView(database: TrainingDb): Promise<SessionView | null> {
  const active = await getActiveSession(database);
  return active ? loadSessionView(database, active.id) : null;
}

/** The most recent distinct labels (one per labelKey), newest first. */
export async function recentLabels(database: TrainingDb, limit = 8): Promise<string[]> {
  const sessions = await database.sessions.orderBy('startedAt').toArray();
  // Newest first; equal startedAt by id descending, whatever order the store returns ties in.
  sessions.sort((a, b) => b.startedAt - a.startedAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const session of sessions) {
    // An unlabeled session ('') is not a label to offer again.
    if (session.labelKey === '' || seen.has(session.labelKey)) continue;
    seen.add(session.labelKey);
    labels.push(session.label);
    if (labels.length === limit) break;
  }
  return labels;
}

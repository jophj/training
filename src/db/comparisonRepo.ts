import Dexie from 'dexie';
import { startedBefore } from '../domain/recap/order';
import { bodyweightEntries } from '../domain/stats/bodyweight';
import { isWorkingSet } from '../domain/stats/volume';
import type { Bodyweight, Exercise, Session, SetEntry, TrainingDb } from './schema';
import { loadBodyweightCentikg } from './settingsRepo';

/** The finished session a live session is compared with, its sets and its exercises' rows. */
export type Baseline = {
  session: Session;
  sets: SetEntry[];
  /** The current rows (so the current `loadType`) of the exercises the sets reference. */
  exercises: Map<string, Exercise>;
};

function newerThan(a: Session, b: Session): boolean {
  return a.startedAt > b.startedAt || (a.startedAt === b.startedAt && a.id > b.id);
}

/**
 * The session volume baseline (SESS-05): the newest finished session with this labelKey that has
 * at least one working set. The excluded (active) session and unfinished sessions never count, and
 * a warm-up-only session is skipped so the baseline is never trivially zero. Newest is by
 * `startedAt`, equal values by id, as `newerThan` in exerciseRepo does. Null when none qualifies.
 * An unlabeled session (labelKey '') has no baseline, so unlabeled sessions are never compared
 * with each other. Throws on Dexie errors; callers catch.
 */
export async function findBaseline(
  database: TrainingDb,
  labelKey: string,
  excludeSessionId: string,
): Promise<Baseline | null> {
  if (labelKey === '') return null;
  const candidates = await database.sessions
    .where('[labelKey+startedAt]')
    .between([labelKey, Dexie.minKey], [labelKey, Dexie.maxKey])
    .toArray();
  const newestFirst = candidates
    .filter((entry) => entry.status === 'finished' && entry.id !== excludeSessionId)
    .sort((a, b) => (newerThan(a, b) ? -1 : newerThan(b, a) ? 1 : 0));
  return firstWithWorkingSet(database, newestFirst);
}

/**
 * The as-of session baseline (D-06): the newest finished session with the same label that started
 * before `session` and has at least one working set. Never the latest session: a recap compares
 * with what came before it, so it does not change when a later session is logged. The recap must
 * never call `findBaseline`. Ordering is `startedBefore` (equal `startedAt` by id). An unlabeled
 * session (labelKey '') has no baseline. Throws on Dexie errors; callers catch.
 */
export async function findBaselineBefore(
  database: TrainingDb,
  session: Pick<Session, 'id' | 'labelKey' | 'startedAt'>,
): Promise<Baseline | null> {
  if (session.labelKey === '') return null;
  // Both bounds inclusive: an equal startedAt with a smaller id is a valid baseline.
  const candidates = await database.sessions
    .where('[labelKey+startedAt]')
    .between([session.labelKey, Dexie.minKey], [session.labelKey, session.startedAt], true, true)
    .toArray();
  const newestFirst = candidates
    .filter(
      (entry) =>
        entry.status === 'finished' && entry.id !== session.id && startedBefore(entry, session),
    )
    .sort((a, b) => (startedBefore(b, a) ? -1 : startedBefore(a, b) ? 1 : 0));
  return firstWithWorkingSet(database, newestFirst);
}

/** The first session (in the given order) that has a working set, with its sets and exercise rows. */
async function firstWithWorkingSet(
  database: TrainingDb,
  newestFirst: Session[],
): Promise<Baseline | null> {
  for (const session of newestFirst) {
    const sets = await database.sets.where('sessionId').equals(session.id).toArray();
    if (!sets.some(isWorkingSet)) continue;
    const exerciseIds = [...new Set(sets.map((entry) => entry.exerciseId))];
    const rows = await database.exercises.bulkGet(exerciseIds);
    const exercises = new Map<string, Exercise>();
    for (const row of rows) {
      if (row) exercises.set(row.id, row);
    }
    return { session, sets, exercises };
  }
  return null;
}

/** The bodyweight setting as zero or one entry. */
export async function loadBodyweights(database: TrainingDb): Promise<Bodyweight[]> {
  return bodyweightEntries(await loadBodyweightCentikg(database));
}

/** The newest finished session that contains an exercise, with that exercise's sets from it. */
export type LastTime = { session: Session; sets: SetEntry[] };

/**
 * The last time an exercise was done (LOG-04): the newest finished session containing it under any
 * label, with its sets in set order, warm-ups included. This is the same walk as `lastTimeSets`
 * (the wheel prefill): the exercise's sets newest first through `[exerciseId+loggedAt]`, skipping
 * `excludeSessionId` and sessions that are not finished, so the card figures and the prefill never
 * name different sessions. The cursor stops at the first qualifying set instead of reading every
 * set the exercise ever had. Null when the exercise has never been done. Throws on Dexie errors;
 * callers catch.
 */
export async function lastTimeFor(
  database: TrainingDb,
  exerciseId: string,
  excludeSessionId: string,
): Promise<LastTime | null> {
  const finishedIds = new Set(
    await database.sessions.where('status').equals('finished').primaryKeys(),
  );
  const newest = await database.sets
    .where('[exerciseId+loggedAt]')
    .between([exerciseId, Dexie.minKey], [exerciseId, Dexie.maxKey])
    .reverse()
    .filter((entry) => entry.sessionId !== excludeSessionId && finishedIds.has(entry.sessionId))
    .first();
  if (newest === undefined) {
    return null;
  }
  const session = await database.sessions.get(newest.sessionId);
  if (session === undefined) {
    return null;
  }
  const sets = await database.sets
    .where('sessionExerciseId')
    .equals(newest.sessionExerciseId)
    .toArray();
  return { session, sets: sets.sort((a, b) => a.index - b.index) };
}

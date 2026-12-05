import type { Bodyweight, Exercise, LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from './bodyweight';
import { isWorkingSet } from './volume';
import {
  earlierOf,
  isValidYmd,
  type RangeId,
  type ResolvedRange,
  resolveRange,
  statsToday,
  weekStart,
  type YMD,
} from './weeks';

// The shared per-session facts every stats fold starts from (D-02, D-15, D-21). Pure: the device
// date is an argument, and nothing here reads a clock or the database.

/** What the loader reads: finished sessions from `from` on, their sets and the lookups. */
export type StatsInput = {
  from: YMD;
  sessions: Session[];
  sets: SetEntry[];
  exercises: Exercise[];
  bodyweights: Bodyweight[];
  firstFinishedDate: YMD | null;
  latestFinishedDate: YMD | null;
  /** The newest finished localDate before `from`, for the gap before the range. */
  lastFinishedBefore: YMD | null;
};

export type SessionFacts = {
  session: Session;
  /** The stats date: `min(session.localDate, today)`. Every fold and calendar cell uses it. */
  date: YMD;
  /** `weekStart(date)`: never after the current week. */
  week: YMD;
  /** The session's sets in set order. */
  sets: SetEntry[];
  /** The bodyweight in force on the session's own date (0 when none is recorded). */
  bodyweightCentikg: number;
};

export type StatsBase = {
  today: YMD;
  range: ResolvedRange;
  /** Kept finished sessions, oldest first. */
  sessions: SessionFacts[];
  exerciseById: ReadonlyMap<string, Exercise>;
  loadTypeOf: (exerciseId: string) => LoadType;
  firstFinishedDate: YMD | null;
  lastTrainingBeforeRange: YMD | null;
};

/** A working set with at least one rep: imported 0-rep rows stay inert in hard sets and RIR. */
export function isCountableSet(set: Pick<SetEntry, 'kind' | 'reps'>): boolean {
  return isWorkingSet(set) && set.reps >= 1;
}

function compareSessions(a: Session, b: Session): number {
  if (a.localDate !== b.localDate) return a.localDate < b.localDate ? -1 : 1;
  if (a.startedAt !== b.startedAt) return a.startedAt - b.startedAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Turns the loader's rows into per-session facts for the range. Only finished sessions with a real
 * localDate are kept (an imported row can carry any text). A session dated after the display today
 * is never dropped: its stats date is the display today, so it counts in the current week, and a
 * session in a later week counts toward the current week (D-02). No week after the current one
 * exists.
 */
export function prepareStats(input: StatsInput, deviceToday: YMD, rangeId: RangeId): StatsBase {
  const kept = input.sessions
    .filter(
      (session) =>
        session.status === 'finished' &&
        isValidYmd(session.localDate) &&
        session.localDate >= input.from,
    )
    .sort(compareSessions);

  // The loader already drops sessions without a real date; the edge dates are re-checked here so a
  // hand-built or imported input can never reach the week math with text that is not a date.
  const firstFinishedDate = isValidYmd(input.firstFinishedDate)
    ? input.firstFinishedDate
    : (kept[0]?.localDate ?? null);
  const latestFinishedDate = isValidYmd(input.latestFinishedDate)
    ? input.latestFinishedDate
    : (kept[kept.length - 1]?.localDate ?? null);
  const lastFinishedBefore = isValidYmd(input.lastFinishedBefore) ? input.lastFinishedBefore : null;

  const today = statsToday(deviceToday, latestFinishedDate);
  const currentWeek = weekStart(today);
  const firstWeek =
    firstFinishedDate === null ? null : weekStart(earlierOf(firstFinishedDate, today));
  const range = resolveRange(rangeId, currentWeek, firstWeek);

  const setsBySession = new Map<string, SetEntry[]>();
  for (const entry of input.sets) {
    const list = setsBySession.get(entry.sessionId);
    if (list) list.push(entry);
    else setsBySession.set(entry.sessionId, [entry]);
  }

  const sessions: SessionFacts[] = kept.map((session) => {
    const date = earlierOf(session.localDate, today);
    const sets = [...(setsBySession.get(session.id) ?? [])].sort((a, b) => a.index - b.index);
    return {
      session,
      date,
      week: weekStart(date),
      sets,
      bodyweightCentikg: bodyweightOnOrBefore(
        input.bodyweights,
        session.localDate,
        session.timezone,
      ).weightCentikg,
    };
  });

  const exerciseById = new Map<string, Exercise>();
  for (const exercise of input.exercises) {
    exerciseById.set(exercise.id, exercise);
  }

  const rangeStart = range.weeks[0];
  let lastTrainingBeforeRange: YMD | null = null;
  if (rangeStart !== undefined) {
    for (const facts of sessions) {
      if (facts.date < rangeStart) lastTrainingBeforeRange = facts.date;
    }
    lastTrainingBeforeRange ??= lastFinishedBefore;
  }

  return {
    today,
    range,
    sessions,
    exerciseById,
    loadTypeOf: (exerciseId) => exerciseById.get(exerciseId)?.loadType ?? 'external',
    firstFinishedDate,
    lastTrainingBeforeRange,
  };
}

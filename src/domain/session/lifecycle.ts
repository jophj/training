import type { Session, SetEntry } from '../../db/schema';

/** A session idle for longer than this is offered for finishing or discarding (6 h). */
export const STALE_SESSION_MS = 21_600_000;

type Started = Pick<Session, 'startedAt'>;
type Logged = Pick<SetEntry, 'loggedAt'>;

/** The latest logged set time (not the last index), else the time the session started. */
export function lastActivityAt(session: Started, sets: readonly Logged[]): number {
  if (sets.length === 0) return session.startedAt;
  return Math.max(...sets.map((entry) => entry.loggedAt));
}

/** True strictly more than STALE_SESSION_MS after the last activity. */
export function isStale(session: Started, sets: readonly Logged[], now: number): boolean {
  return now - lastActivityAt(session, sets) > STALE_SESSION_MS;
}

/** A finished session ends at its last logged set; null when there are no sets. */
export function finishEndedAt(sets: readonly Logged[]): number | null {
  if (sets.length === 0) return null;
  return Math.max(...sets.map((entry) => entry.loggedAt));
}

/** Whole minutes between two instants, rounded down and never negative. */
export function elapsedMinutes(fromMs: number, toMs: number): number {
  return Math.max(0, Math.floor((toMs - fromMs) / 60_000));
}

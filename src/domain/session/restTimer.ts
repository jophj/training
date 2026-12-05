// The rest timer as data (LOG-05). One device-local meta row holds which set started the rest and
// when. The timer counts up from the logged set's time and has no end; everything shown is derived
// from `startedAt` and the current time, never from a counter that a throttled or frozen WebView
// could leave behind.

export interface RestTimerRow {
  sessionId: string;
  setId: string;
  startedAt: number;
}

/**
 * Reads the meta value back as a row, or null for anything that is not one (imported junk). Any
 * other field is ignored: a row written by an older version also stored an end time, and it keeps
 * working as a row that counts up from its start.
 */
export function parseRestTimerRow(value: unknown): RestTimerRow | null {
  if (typeof value !== 'object' || value === null) return null;
  const { sessionId, setId, startedAt } = value as Record<string, unknown>;
  if (typeof sessionId !== 'string' || typeof setId !== 'string') return null;
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt)) return null;
  return { sessionId, setId, startedAt };
}

export type RestPhase = { kind: 'running'; elapsedSeconds: number } | { kind: 'hidden' };

/** Whole seconds since the start. A clock that moved back shows 0:00; there is no cap and no hide. */
export function restPhase(row: RestTimerRow | null, now: number): RestPhase {
  if (row === null) return { kind: 'hidden' };
  return { kind: 'running', elapsedSeconds: Math.floor(Math.max(0, now - row.startedAt) / 1000) };
}

/** Milliseconds until the next whole-second boundary measured from `startedAt`, always 1..1000. */
export function nextTickDelay(row: RestTimerRow, now: number): number {
  const elapsedInSecond = (((now - row.startedAt) % 1000) + 1000) % 1000;
  return 1000 - elapsedInSecond;
}

/** Whole seconds as m:ss with unpadded minutes: 120 is 2:00, 5 is 0:05. */
export function formatMmSs(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

// The rest timer as data (LOG-05). One device-local meta row holds when the rest started and when
// it ends; everything shown is derived from `endsAt` and the current time, never from a counter
// that a throttled or frozen WebView could leave behind.

/** The bar hides itself this long after the rest ended. */
export const HIDE_AFTER_MS = 600_000;
/** +30 s is disabled above 9:30 remaining, so a rest never exceeds this. */
export const MAX_REMAINING_MS = 600_000;

export interface RestTimerRow {
  sessionId: string;
  setId: string;
  startedAt: number;
  endsAt: number;
}

/** Reads the meta value back as a row, or null for anything that is not one (imported junk). */
export function parseRestTimerRow(value: unknown): RestTimerRow | null {
  if (typeof value !== 'object' || value === null) return null;
  const { sessionId, setId, startedAt, endsAt } = value as Record<string, unknown>;
  if (typeof sessionId !== 'string' || typeof setId !== 'string') return null;
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt)) return null;
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return null;
  return { sessionId, setId, startedAt, endsAt };
}

export type RestPhase =
  /** `displaySeconds` is rounded up, so it reads 0:01 until the end. */
  | { kind: 'running'; displaySeconds: number }
  | { kind: 'over'; overSeconds: number }
  | { kind: 'hidden' };

export function restPhase(row: RestTimerRow | null, now: number): RestPhase {
  if (row === null) return { kind: 'hidden' };
  if (now < row.endsAt) {
    return { kind: 'running', displaySeconds: Math.ceil((row.endsAt - now) / 1000) };
  }
  const over = now - row.endsAt;
  return over > HIDE_AFTER_MS
    ? { kind: 'hidden' }
    : { kind: 'over', overSeconds: Math.floor(over / 1000) };
}

/** Milliseconds until the next whole-second boundary measured from `endsAt`, in both directions. */
export function nextTickDelay(row: RestTimerRow, now: number): number {
  const phase = (((row.endsAt - now) % 1000) + 1000) % 1000;
  return phase === 0 ? 1000 : phase;
}

/** Whole seconds as m:ss with unpadded minutes: 120 is 2:00, 5 is 0:05. */
export function formatMmSs(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

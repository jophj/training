import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../../db/schema';
import {
  HIDE_AFTER_MS,
  nextTickDelay,
  parseRestTimerRow,
  type RestPhase,
  type RestTimerRow,
  restPhase,
} from '../../domain/session/restTimer';

export interface RestTimerState {
  row: RestTimerRow | null;
  phase: RestPhase;
  now: number;
}

/**
 * The current time, read from the clock on every render and repainted on second boundaries aligned
 * to `row.endsAt` and at once when the page becomes visible again. Nothing is counted down, so a
 * frozen or throttled WebView shows the right value on its first paint after waking.
 */
export function useAlignedNow(row: RestTimerRow | null): number {
  const [, setPaint] = useState(0);
  const endsAt = row?.endsAt ?? null;

  useEffect(() => {
    if (endsAt === null) return;
    const aligned: RestTimerRow = { sessionId: '', setId: '', startedAt: endsAt, endsAt };
    let timer: ReturnType<typeof setTimeout>;
    const repaint = () => setPaint((count) => count + 1);
    const arm = () => {
      timer = setTimeout(tick, nextTickDelay(aligned, Date.now()));
    };
    const tick = () => {
      repaint();
      // Past the hide time the bar is gone; nothing left to repaint until the row changes.
      if (Date.now() - endsAt <= HIDE_AFTER_MS) arm();
    };
    arm();
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      repaint();
      clearTimeout(timer);
      arm();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [endsAt]);

  return Date.now();
}

/**
 * The live rest timer for one session. A row that belongs to another session is no timer at all.
 */
export function useRestTimer(sessionId: string): RestTimerState {
  const stored = useLiveQuery(() => db.meta.get('restTimer'), []);
  const parsed = useMemo(() => parseRestTimerRow(stored?.value), [stored]);
  const row = parsed !== null && parsed.sessionId === sessionId ? parsed : null;
  const now = useAlignedNow(row);
  return { row, phase: restPhase(row, now), now };
}

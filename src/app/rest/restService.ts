import { db, type SetEntry, type TrainingDb } from '../../db/schema';
import { loadSessionSettings } from '../../db/settingsRepo';
import {
  adjustEnd,
  formatMmSs,
  parseRestTimerRow,
  type RestTimerRow,
} from '../../domain/session/restTimer';
import { type RestAlertStatus, type RestAlertsPort, restAlerts } from '../../platform/restAlerts';
import { restCopy } from '../../ui/copy/rest';

export interface RestServiceDeps {
  database: TrainingDb;
  alerts: RestAlertsPort;
  now?: () => number;
}

export interface RestService {
  /** Starts a rest from a logged set, replacing any running or ended one. Never rejects. */
  start(set: SetEntry): Promise<void>;
  /** Moves the end by `deltaMs`; reaching now ends the rest silently. Ignores a missing or ended rest. */
  adjust(deltaMs: number): Promise<void>;
  /** Clears the timer (Skip). */
  skip(): Promise<void>;
  /** Clears the timer (Hide after the rest ended). */
  hide(): Promise<void>;
  /** Clears the timer (the session ended or another owner took over). */
  clear(): Promise<void>;
  /**
   * Brings the stored timer and the system alert in line with the active session: a timer of any
   * other session (or none active) is deleted with its alert; a timer still running gets its alert
   * set again; a timer already over gets none. `null` means no session is active. Never rejects.
   */
  reconcile(activeSessionId: string | null): Promise<void>;
  /** 'native' when a system alert is pending for the current rest, so the app does not vibrate itself. */
  alertMode(): 'native' | 'none';
  /** Re-reads notification permission and exact-alarm state from the port. Never rejects. */
  refreshAlertStatus(): Promise<void>;
  /** The last status read, or null before the first read finished. */
  getAlertStatus(): RestAlertStatus | null;
  /** Calls `listener` whenever the status read changes. Returns the unsubscribe function. */
  subscribeAlertStatus(listener: () => void): () => void;
}

/** An alert is only worth setting when the end is more than this far away (matches the port). */
const MIN_LEAD_MS = 1000;

function reportFailure(error: unknown) {
  // The error name only, never data.
  console.warn(
    'The rest timer could not be updated:',
    error instanceof Error ? error.name : 'Error',
  );
}

/**
 * Start, adjust, skip and hide over the device-local `restTimer` meta row, with the system
 * alert kept in step with it. Every method resolves: a failing database or alert port must never
 * get in the way of logging.
 */
export function createRestService({
  database,
  alerts,
  now = () => Date.now(),
}: RestServiceDeps): RestService {
  let mode: 'native' | 'none' = 'none';
  let status: RestAlertStatus | null = null;
  const listeners = new Set<() => void>();
  // Alert calls run one after another: two overlapping cancel-then-schedule pairs could otherwise
  // leave the alert of the older rest pending.
  let alertQueue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = alertQueue.then(job, job);
    alertQueue = run.catch(() => {});
    return run;
  }

  async function exerciseName(exerciseId: string | undefined): Promise<string | undefined> {
    if (exerciseId === undefined) return undefined;
    try {
      return (await database.exercises.get(exerciseId))?.name;
    } catch {
      // The alert still goes out, with the fallback text.
      return undefined;
    }
  }

  async function bodyFor(row: RestTimerRow, exerciseId: string | undefined): Promise<string> {
    const mmss = formatMmSs(Math.round((row.endsAt - row.startedAt) / 1000));
    const name = await exerciseName(exerciseId);
    return name === undefined
      ? restCopy.notification.fallbackBody(mmss)
      : restCopy.notification.body(name, mmss);
  }

  async function setAlert(row: RestTimerRow, exerciseId: string | undefined): Promise<void> {
    const body = await bodyFor(row, exerciseId);
    mode = await enqueue(() => alerts.schedule(row.endsAt, restCopy.notification.title, body));
  }

  async function dropAlert(): Promise<void> {
    mode = 'none';
    await enqueue(() => alerts.cancel());
  }

  async function start(set: SetEntry): Promise<void> {
    try {
      const { restSeconds } = await loadSessionSettings(database);
      const row: RestTimerRow = {
        sessionId: set.sessionId,
        setId: set.id,
        startedAt: set.loggedAt,
        endsAt: set.loggedAt + restSeconds * 1000,
      };
      await database.meta.put({ key: 'restTimer', value: row });
      await setAlert(row, set.exerciseId);
    } catch (error) {
      reportFailure(error);
    }
  }

  async function adjust(deltaMs: number): Promise<void> {
    try {
      const row = parseRestTimerRow((await database.meta.get('restTimer'))?.value);
      const at = now();
      if (row === null || row.endsAt <= at) return;
      // Reaching now ends the rest silently: the bar sees a changed endsAt, not a natural crossing.
      const next = adjustEnd(row, deltaMs, at) ?? { ...row, endsAt: at };
      await database.meta.put({ key: 'restTimer', value: next });
      if (next.endsAt <= at) {
        await dropAlert();
      } else {
        await setAlert(next, (await database.sets.get(next.setId))?.exerciseId);
      }
    } catch (error) {
      reportFailure(error);
    }
  }

  async function remove(): Promise<void> {
    try {
      await database.meta.delete('restTimer');
    } catch (error) {
      reportFailure(error);
    }
    try {
      await dropAlert();
    } catch (error) {
      reportFailure(error);
    }
  }

  async function reconcile(activeSessionId: string | null): Promise<void> {
    try {
      // Read and delete in one transaction, so a rest started between the two is never deleted.
      const { row, orphaned } = await database.transaction('rw', database.meta, async () => {
        const stored = parseRestTimerRow((await database.meta.get('restTimer'))?.value);
        if (stored !== null && stored.sessionId !== activeSessionId) {
          await database.meta.delete('restTimer');
          return { row: stored, orphaned: true };
        }
        return { row: stored, orphaned: false };
      });
      if (row === null) return;
      if (orphaned) {
        await dropAlert();
        return;
      }
      if (row.endsAt > now() + MIN_LEAD_MS) {
        await enqueue(() => alerts.cancel());
        await setAlert(row, (await database.sets.get(row.setId))?.exerciseId);
      } else {
        // Over, or about to be: no new alert, the bar shows the overtime.
        mode = 'none';
      }
    } catch (error) {
      reportFailure(error);
    }
  }

  async function refreshAlertStatus(): Promise<void> {
    try {
      const next = await alerts.status();
      if (status?.display === next.display && status.exact === next.exact) return;
      status = next;
      for (const listener of [...listeners]) listener();
    } catch (error) {
      reportFailure(error);
    }
  }

  return {
    start,
    adjust,
    skip: remove,
    hide: remove,
    clear: remove,
    reconcile,
    alertMode: () => mode,
    refreshAlertStatus,
    getAlertStatus: () => status,
    subscribeAlertStatus(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const appRestService: RestService = createRestService({ database: db, alerts: restAlerts });

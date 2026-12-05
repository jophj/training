import { db, type SetEntry, type TrainingDb } from '../../db/schema';
import { parseRestTimerRow, type RestTimerRow } from '../../domain/session/restTimer';
import { type RestAlertStatus, type RestAlertsPort, restAlerts } from '../../platform/restAlerts';

export interface RestServiceDeps {
  database: TrainingDb;
  alerts: RestAlertsPort;
}

export interface RestService {
  /** Starts the stopwatch from a logged set, replacing the earlier one. Never rejects. */
  start(set: SetEntry): Promise<void>;
  /** Clears the timer (the session ended or another owner took over). Never rejects. */
  clear(): Promise<void>;
  /**
   * Deletes a stored timer that belongs to another session (or to none when no session is active).
   * `null` means no session is active. Never rejects.
   */
  reconcile(activeSessionId: string | null): Promise<void>;
  /** Re-reads notification permission and exact-alarm state from the port. Never rejects. */
  refreshAlertStatus(): Promise<void>;
  /** The last status read, or null before the first read finished. */
  getAlertStatus(): RestAlertStatus | null;
  /** Calls `listener` whenever the status read changes. Returns the unsubscribe function. */
  subscribeAlertStatus(listener: () => void): () => void;
}

function reportFailure(error: unknown) {
  // The error name only, never data.
  console.warn(
    'The rest timer could not be updated:',
    error instanceof Error ? error.name : 'Error',
  );
}

/**
 * Start, clear and reconcile over the device-local `restTimer` meta row. Every method resolves: a
 * failing database must never get in the way of logging.
 */
export function createRestService({ database, alerts }: RestServiceDeps): RestService {
  let status: RestAlertStatus | null = null;
  const listeners = new Set<() => void>();

  async function start(set: SetEntry): Promise<void> {
    try {
      const row: RestTimerRow = {
        sessionId: set.sessionId,
        setId: set.id,
        startedAt: set.loggedAt,
      };
      await database.meta.put({ key: 'restTimer', value: row });
    } catch (error) {
      reportFailure(error);
    }
  }

  async function clear(): Promise<void> {
    try {
      await database.meta.delete('restTimer');
    } catch (error) {
      reportFailure(error);
    }
  }

  async function reconcile(activeSessionId: string | null): Promise<void> {
    try {
      // Read and delete in one transaction, so a rest started between the two is never deleted.
      await database.transaction('rw', database.meta, async () => {
        const stored = parseRestTimerRow((await database.meta.get('restTimer'))?.value);
        if (stored !== null && stored.sessionId !== activeSessionId) {
          await database.meta.delete('restTimer');
        }
      });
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
    clear,
    reconcile,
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

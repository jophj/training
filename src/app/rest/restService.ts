import { db, type SetEntry, type TrainingDb } from '../../db/schema';
import { loadSessionSettings } from '../../db/settingsRepo';
import { adjustEnd, parseRestTimerRow, type RestTimerRow } from '../../domain/session/restTimer';

export interface RestServiceDeps {
  database: TrainingDb;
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
}

function reportFailure(error: unknown) {
  // The error name only, never data.
  console.warn(
    'The rest timer could not be updated:',
    error instanceof Error ? error.name : 'Error',
  );
}

/**
 * Start, adjust, skip and hide over the device-local `restTimer` meta row. Every method resolves:
 * a failing database must never get in the way of logging.
 */
export function createRestService({
  database,
  now = () => Date.now(),
}: RestServiceDeps): RestService {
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
  }

  return { start, adjust, skip: remove, hide: remove, clear: remove };
}

export const appRestService: RestService = createRestService({ database: db });

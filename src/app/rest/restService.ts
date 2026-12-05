import { db, type SetEntry, type TrainingDb } from '../../db/schema';
import { loadSessionSettings } from '../../db/settingsRepo';
import type { RestTimerRow } from '../../domain/session/restTimer';

export interface RestServiceDeps {
  database: TrainingDb;
  now?: () => number;
}

export interface RestService {
  /** Starts a rest from a logged set, replacing any running or ended one. Never rejects. */
  start(set: SetEntry): Promise<void>;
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
export function createRestService({ database }: RestServiceDeps): RestService {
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

  return { start };
}

export const appRestService: RestService = createRestService({ database: db });

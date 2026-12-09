import { buildSessionRecap, type SessionRecap } from '../domain/recap/sessionRecap';
import { loadBodyweights } from './comparisonRepo';
import { loadSessionDetail, type SessionDetailData } from './historyRepo';
import type { TrainingDb } from './schema';
import { loadStatsSettings } from './settingsRepo';

/**
 * What the session screen reads: the Phase 4 detail (edit mode) and the recap folded from the same
 * snapshot. `recap` is null while the session is not finished (the screen redirects).
 */
export type SessionRecapData = {
  detail: SessionDetailData;
  recap: SessionRecap | null;
};

/**
 * The one loader of the recap and of edit mode. Read-only: it opens a read transaction and writes
 * nothing, and nothing it returns is cached or stored (06-RESEARCH Anti-Pattern 3), so every
 * edit shows in both modes at once. The fold runs inside the transaction, so both modes see one
 * snapshot. Null when the session does not exist. Throws on Dexie errors; the screen catches.
 */
export async function loadSessionRecap(
  database: TrainingDb,
  sessionId: string,
): Promise<SessionRecapData | null> {
  return database.transaction(
    'r',
    [
      database.sessions,
      database.sessionExercises,
      database.sets,
      database.exercises,
      database.templates,
      database.settings,
    ],
    async () => {
      const detail = await loadSessionDetail(database, sessionId);
      if (detail === null) return null;
      if (detail.view.session.status !== 'finished') return { detail, recap: null };
      const bodyweights = await loadBodyweights(database);
      const { hardSetMaxRirHalves } = await loadStatsSettings(database);
      return {
        detail,
        recap: buildSessionRecap({ view: detail.view, bodyweights, hardSetMaxRirHalves }),
      };
    },
  );
}

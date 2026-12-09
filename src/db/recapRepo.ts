import { buildSessionRecap, type SessionRecap } from '../domain/recap/sessionRecap';
import { findBaselineBefore, loadBodyweights } from './comparisonRepo';
import { loadSessionDetail, type SessionDetailData } from './historyRepo';
import type { TrainingDb } from './schema';
import { loadStatsSettings } from './settingsRepo';

/**
 * What the session screen reads: the Phase 4 detail (edit mode) and the recap folded from the same
 * reads. `recap` is null while the session is not finished (the screen redirects).
 */
export type SessionRecapData = {
  detail: SessionDetailData;
  recap: SessionRecap | null;
};

/**
 * The one loader of the recap and of edit mode. Read-only: it writes nothing, and nothing it
 * returns is cached or stored (06-RESEARCH Anti-Pattern 3), so every edit shows in both modes at
 * once. The reads are sequential and run outside an explicit Dexie transaction, like
 * `loadSessionDetail` (Phase 4): inside a live query, an explicit read transaction fails with
 * PrematureCommitError when the query re-runs after a write to the session, and a torn read is
 * replaced by the re-run the next write triggers. Null when the session does not exist. Throws on
 * Dexie errors; the screen catches.
 */
export async function loadSessionRecap(
  database: TrainingDb,
  sessionId: string,
): Promise<SessionRecapData | null> {
  const detail = await loadSessionDetail(database, sessionId);
  if (detail === null) return null;
  if (detail.view.session.status !== 'finished') return { detail, recap: null };
  const bodyweights = await loadBodyweights(database);
  const { hardSetMaxRirHalves } = await loadStatsSettings(database);
  const baseline = await findBaselineBefore(database, detail.view.session);
  return {
    detail,
    recap: buildSessionRecap({ view: detail.view, bodyweights, hardSetMaxRirHalves, baseline }),
  };
}

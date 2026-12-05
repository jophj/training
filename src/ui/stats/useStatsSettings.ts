import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import {
  DEFAULT_STATS_SETTINGS,
  loadStatsSettings,
  type StatsSettings,
} from '../../db/settingsRepo';

/**
 * The two Stats settings from a live read: undefined until the first answer, so a card can tell
 * "not loaded yet" from a value. A failed read answers the defaults rather than throwing.
 */
export function useStatsSettings(): StatsSettings | undefined {
  return useLiveQuery(async () => {
    try {
      return await loadStatsSettings(db);
    } catch {
      return DEFAULT_STATS_SETTINGS;
    }
  }, []);
}

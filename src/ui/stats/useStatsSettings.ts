import { DEFAULT_STATS_SETTINGS, type StatsSettings } from '../../db/settingsRepo';
import { FAILED, LOADING, useLiveData } from '../data/liveData';
import { statsSettingsQuery } from '../data/queries';

/**
 * The two Stats settings from a live read: undefined until the first answer, so a card can tell
 * "not loaded yet" from a value. A failed read answers the defaults rather than throwing.
 */
export function useStatsSettings(): StatsSettings | undefined {
  const settings = useLiveData(statsSettingsQuery);
  if (settings === LOADING) return undefined;
  return settings === FAILED ? DEFAULT_STATS_SETTINGS : settings;
}

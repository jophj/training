import type { TrainingDb } from '../../db/schema';
import {
  HARD_SET_MAX_RIR_HALVES_MAX,
  HARD_SET_MAX_RIR_HALVES_MIN,
  readHardSetMaxRirHalves,
  readWeeklySessionTarget,
  WEEKLY_SESSION_TARGET_MAX,
  WEEKLY_SESSION_TARGET_MIN,
} from '../../db/settingsRepo';

/** 'unchanged' means the stored value already equals the request: nothing was written. */
export type StatsSettingOutcome = 'saved' | 'unchanged' | 'failed';

type StatsSettingKey = 'weeklySessionTarget' | 'hardSetMaxRirHalves';

/**
 * Rounds and clamps the request, then in one read-write transaction compares it with the current
 * value (read through the validating reader, so a junk row counts as the default) and writes only
 * a different value. The caller requests the backup on 'saved', as for every other setting.
 */
async function writeStatsSetting(
  database: TrainingDb,
  key: StatsSettingKey,
  request: number,
  min: number,
  max: number,
  read: (value: unknown) => number,
): Promise<StatsSettingOutcome> {
  const value = Math.min(max, Math.max(min, Math.round(request)));
  try {
    return await database.transaction('rw', database.settings, async () => {
      const current = await database.settings.get(key);
      if (read(current?.value) === value) return 'unchanged';
      await database.settings.put({ key, value });
      return 'saved';
    });
  } catch (error) {
    // The error name only, never the value.
    console.warn('Saving a Stats setting failed:', error instanceof Error ? error.name : 'Error');
    return 'failed';
  }
}

/** Whole sessions per week, 1 to 14. */
export async function setWeeklySessionTarget(
  database: TrainingDb,
  target: number,
): Promise<StatsSettingOutcome> {
  return writeStatsSetting(
    database,
    'weeklySessionTarget',
    target,
    WEEKLY_SESSION_TARGET_MIN,
    WEEKLY_SESSION_TARGET_MAX,
    readWeeklySessionTarget,
  );
}

/** Half-RIR, 0 to 10 (RIR 0 to 5). */
export async function setHardSetThreshold(
  database: TrainingDb,
  rirHalves: number,
): Promise<StatsSettingOutcome> {
  return writeStatsSetting(
    database,
    'hardSetMaxRirHalves',
    rirHalves,
    HARD_SET_MAX_RIR_HALVES_MIN,
    HARD_SET_MAX_RIR_HALVES_MAX,
    readHardSetMaxRirHalves,
  );
}

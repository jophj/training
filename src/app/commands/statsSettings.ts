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

/** Null for NaN: `Math.min`/`Math.max` pass it through, and it must never reach a stored row. */
function clampWhole(request: number, min: number, max: number): number | null {
  if (Number.isNaN(request)) return null;
  return Math.min(max, Math.max(min, Math.round(request)));
}

/**
 * Inside the caller's read-write transaction: compares the value with the current one (read
 * through the validating reader, so a junk row counts as the default) and writes only a different
 * value.
 */
async function putIfChanged(
  database: TrainingDb,
  key: StatsSettingKey,
  value: number,
  read: (stored: unknown) => number,
): Promise<'saved' | 'unchanged'> {
  const current = await database.settings.get(key);
  if (read(current?.value) === value) return 'unchanged';
  await database.settings.put({ key, value });
  return 'saved';
}

/** A failed write is logged by error name only, never the value. */
function failed(error: unknown): 'failed' {
  console.warn('Saving a Stats setting failed:', error instanceof Error ? error.name : 'Error');
  return 'failed';
}

/**
 * Whole sessions per week: rounded, clamped to 1..14, then written in one read-write transaction.
 * NaN is refused ('failed') and nothing is written. The caller requests the backup on 'saved', as
 * for every other setting.
 */
export async function setWeeklySessionTarget(
  database: TrainingDb,
  target: number,
): Promise<StatsSettingOutcome> {
  const value = clampWhole(target, WEEKLY_SESSION_TARGET_MIN, WEEKLY_SESSION_TARGET_MAX);
  if (value === null) return failed(new TypeError('not a number'));
  try {
    return await database.transaction('rw', database.settings, () =>
      putIfChanged(database, 'weeklySessionTarget', value, readWeeklySessionTarget),
    );
  } catch (error) {
    return failed(error);
  }
}

/**
 * Half-RIR (RIR 0 to 5 in halves): rounded, clamped to 0..10, then written in one read-write
 * transaction. NaN is refused ('failed') and nothing is written. The caller requests the backup on
 * 'saved'.
 */
export async function setHardSetThreshold(
  database: TrainingDb,
  rirHalves: number,
): Promise<StatsSettingOutcome> {
  const value = clampWhole(rirHalves, HARD_SET_MAX_RIR_HALVES_MIN, HARD_SET_MAX_RIR_HALVES_MAX);
  if (value === null) return failed(new TypeError('not a number'));
  try {
    return await database.transaction('rw', database.settings, () =>
      putIfChanged(database, 'hardSetMaxRirHalves', value, readHardSetMaxRirHalves),
    );
  } catch (error) {
    return failed(error);
  }
}

import type { TrainingDb } from './schema';

// Typed access to the `settings` key/value table for the session settings. An import can put any
// JSON under any key (the backup schema is z.record(z.string(), z.json())), so every value is
// validated and clamped on read and a missing or junk row means the default.

// An older version also stored a rest-time key in this table. It may still be present and it
// still travels in backups, but nothing reads it any more.

export interface SessionSettings {
  keepAwake: boolean;
}

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  keepAwake: true,
};

export type SessionSettingKey = keyof SessionSettings;

/** A stored boolean, else on. */
export function readKeepAwake(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

export async function loadSessionSettings(database: TrainingDb): Promise<SessionSettings> {
  const keepAwake = await database.settings.get('keepAwake');
  return { keepAwake: readKeepAwake(keepAwake?.value) };
}

/** Writes one setting. The caller requests the backup on 'saved'. */
export async function saveSetting(
  database: TrainingDb,
  key: SessionSettingKey,
  value: boolean,
): Promise<'saved' | 'failed'> {
  try {
    await database.settings.put({ key, value });
    return 'saved';
  } catch (error) {
    // The error name only, never data.
    console.warn('Saving a setting failed:', error instanceof Error ? error.name : 'Error');
    return 'failed';
  }
}

// The two Stats settings (D-12). Stored as plain settings rows: no schema change, and they travel
// in every export and rolling backup under these key names. An import can put any JSON under them,
// so a reader accepts only a safe integer inside its range and everything else is the default.

export const WEEKLY_SESSION_TARGET_DEFAULT = 3;
export const WEEKLY_SESSION_TARGET_MIN = 1;
export const WEEKLY_SESSION_TARGET_MAX = 14;

/** The hard-set threshold is stored as half-RIR (RIR 3 is 6): 0..10 for RIR 0..5. */
export const HARD_SET_MAX_RIR_HALVES_DEFAULT = 6;
export const HARD_SET_MAX_RIR_HALVES_MIN = 0;
export const HARD_SET_MAX_RIR_HALVES_MAX = 10;

export interface StatsSettings {
  weeklySessionTarget: number;
  hardSetMaxRirHalves: number;
}

export const DEFAULT_STATS_SETTINGS: StatsSettings = {
  weeklySessionTarget: WEEKLY_SESSION_TARGET_DEFAULT,
  hardSetMaxRirHalves: HARD_SET_MAX_RIR_HALVES_DEFAULT,
};

function readIntegerInRange(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
    ? value
    : fallback;
}

/** A stored whole number of sessions from 1 to 14, else 3. Nothing is rounded. */
export function readWeeklySessionTarget(value: unknown): number {
  return readIntegerInRange(
    value,
    WEEKLY_SESSION_TARGET_MIN,
    WEEKLY_SESSION_TARGET_MAX,
    WEEKLY_SESSION_TARGET_DEFAULT,
  );
}

/** A stored whole number of half-RIR from 0 to 10, else 6 (RIR 3). Nothing is rounded. */
export function readHardSetMaxRirHalves(value: unknown): number {
  return readIntegerInRange(
    value,
    HARD_SET_MAX_RIR_HALVES_MIN,
    HARD_SET_MAX_RIR_HALVES_MAX,
    HARD_SET_MAX_RIR_HALVES_DEFAULT,
  );
}

export async function loadStatsSettings(database: TrainingDb): Promise<StatsSettings> {
  const [target, threshold] = await Promise.all([
    database.settings.get('weeklySessionTarget'),
    database.settings.get('hardSetMaxRirHalves'),
  ]);
  return {
    weeklySessionTarget: readWeeklySessionTarget(target?.value),
    hardSetMaxRirHalves: readHardSetMaxRirHalves(threshold?.value),
  };
}

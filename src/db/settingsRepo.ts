import type { TrainingDb } from './schema';

// Typed access to the `settings` key/value table for the session settings. An import can put any
// JSON under any key (the backup schema is z.record(z.string(), z.json())), so every value is
// validated and clamped on read and a missing or junk row means the default.

export const REST_SECONDS_DEFAULT = 120;
const REST_SECONDS_MIN = 30;
const REST_SECONDS_MAX = 300;
const REST_SECONDS_STEP = 15;

/** 0:30 to 5:00 in 15 s steps: 19 values. */
export const REST_SECONDS_OPTIONS: readonly number[] = Array.from(
  { length: (REST_SECONDS_MAX - REST_SECONDS_MIN) / REST_SECONDS_STEP + 1 },
  (_, index) => REST_SECONDS_MIN + index * REST_SECONDS_STEP,
);

export interface SessionSettings {
  keepAwake: boolean;
  restSeconds: number;
}

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  keepAwake: true,
  restSeconds: REST_SECONDS_DEFAULT,
};

export type SessionSettingKey = keyof SessionSettings;

/** A stored boolean, else on. */
export function readKeepAwake(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

/** A finite number rounded to a 15 s step and clamped to 30..300, else 120. */
export function readRestSeconds(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return REST_SECONDS_DEFAULT;
  }
  const stepped = Math.round(value / REST_SECONDS_STEP) * REST_SECONDS_STEP;
  return Math.min(REST_SECONDS_MAX, Math.max(REST_SECONDS_MIN, stepped));
}

export async function loadSessionSettings(database: TrainingDb): Promise<SessionSettings> {
  const [keepAwake, restSeconds] = await Promise.all([
    database.settings.get('keepAwake'),
    database.settings.get('restSeconds'),
  ]);
  return {
    keepAwake: readKeepAwake(keepAwake?.value),
    restSeconds: readRestSeconds(restSeconds?.value),
  };
}

/** Writes one setting. The caller requests the backup on 'saved'. */
export async function saveSetting(
  database: TrainingDb,
  key: SessionSettingKey,
  value: boolean | number,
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

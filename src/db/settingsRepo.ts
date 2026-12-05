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

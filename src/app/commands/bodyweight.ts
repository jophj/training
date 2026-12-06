import type { TrainingDb } from '../../db/schema';
import {
  BODYWEIGHT_MAX_CENTIKG,
  BODYWEIGHT_MIN_CENTIKG,
  BODYWEIGHT_SETTING_KEY,
} from '../../db/settingsRepo';

export { BODYWEIGHT_MAX_CENTIKG, BODYWEIGHT_MIN_CENTIKG };

/**
 * Reads the text typed in the Settings bodyweight field. Digits with at most one ',' or '.' as the
 * decimal separator are accepted (surrounding spaces ignored); anything else is null. The value is
 * rounded to 0.1 kg and returned in centikg. Null also for a value outside 30 to 300 kg.
 */
export function parseBodyweightInput(text: string): number | null {
  const tidy = text.trim();
  if (!/^\d+(?:[.,]\d*)?$/.test(tidy)) return null;
  // The exponent form shifts the decimal point in the text, so '82.45' becomes exactly 824.5.
  const tenths = Number(`${tidy.replace(',', '.')}e1`);
  if (!Number.isFinite(tenths)) return null;
  const centikg = Math.round(tenths) * 10;
  return centikg >= BODYWEIGHT_MIN_CENTIKG && centikg <= BODYWEIGHT_MAX_CENTIKG ? centikg : null;
}

export type SaveBodyweightOutcome = { kind: 'saved' } | { kind: 'invalid' } | { kind: 'failed' };

/**
 * Writes the bodyweight: one settings row, overwritten on each save. A value that is not an
 * integer number of centikg from 30 to 300 kg resolves `invalid` and writes nothing.
 */
export async function saveBodyweight(
  database: TrainingDb,
  weightCentikg: number,
): Promise<SaveBodyweightOutcome> {
  if (
    !Number.isInteger(weightCentikg) ||
    weightCentikg < BODYWEIGHT_MIN_CENTIKG ||
    weightCentikg > BODYWEIGHT_MAX_CENTIKG
  ) {
    return { kind: 'invalid' };
  }
  try {
    await database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: weightCentikg });
    return { kind: 'saved' };
  } catch (error) {
    // Only the error name is logged: never a weight.
    console.warn('Bodyweight could not be saved:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

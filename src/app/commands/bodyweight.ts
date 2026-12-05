import type { Bodyweight, TrainingDb } from '../../db/schema';
import { newId } from '../../domain/ids';
import { localDay } from '../../domain/time';

/** The accepted bodyweight range in centikg: 30 to 300 kg. */
export const BODYWEIGHT_MIN_CENTIKG = 3000;
export const BODYWEIGHT_MAX_CENTIKG = 30000;

const DAY_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Reads the text typed in the bodyweight sheet. Digits with at most one ',' or '.' as the decimal
 * separator are accepted (surrounding spaces ignored); anything else is null. The value is rounded
 * to 0.1 kg and returned in centikg. Null also for a value outside 30 to 300 kg.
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

export type SaveBodyweightOutcome =
  | { kind: 'saved'; id: string }
  | { kind: 'invalid' }
  | { kind: 'failed' };

/**
 * Writes today's bodyweight. In one read-write transaction any entry dated on the same
 * device-local day is removed, then one entry dated `now()` is added: a second entry on a day
 * replaces the first, entries on other days are kept. Only `measuredAt` is read, within 48 hours
 * of now, so no row of another day is touched.
 */
export async function saveBodyweight(
  database: TrainingDb,
  weightCentikg: number,
  now: () => number = Date.now,
): Promise<SaveBodyweightOutcome> {
  if (
    !Number.isInteger(weightCentikg) ||
    weightCentikg < BODYWEIGHT_MIN_CENTIKG ||
    weightCentikg > BODYWEIGHT_MAX_CENTIKG
  ) {
    return { kind: 'invalid' };
  }

  async function write(): Promise<SaveBodyweightOutcome> {
    const at = now();
    const today = localDay(new Date(at));
    const sameDay = await database.bodyweights
      .where('measuredAt')
      .between(at - DAY_WINDOW_MS, at + DAY_WINDOW_MS, true, true)
      .filter((row) => localDay(new Date(row.measuredAt)) === today)
      .primaryKeys();
    await database.bodyweights.bulkDelete(sameDay);
    const row: Bodyweight = { id: newId(), measuredAt: at, weightCentikg };
    await database.bodyweights.add(row);
    return { kind: 'saved', id: row.id };
  }

  try {
    return await database.transaction('rw', database.bodyweights, write);
  } catch (error) {
    // Only the error name is logged: never a weight.
    console.warn('Bodyweight could not be saved:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

/** Deletes one entry; an unknown id still resolves as `deleted`. */
export async function deleteBodyweight(
  database: TrainingDb,
  id: string,
): Promise<'deleted' | 'failed'> {
  try {
    await database.bodyweights.delete(id);
    return 'deleted';
  } catch (error) {
    console.warn('Bodyweight could not be deleted:', error instanceof Error ? error.name : 'Error');
    return 'failed';
  }
}

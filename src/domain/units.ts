// Wheel grids for logging a set (LOG-01). The wheels are index based: a wheel position is an
// index into one of these grids, and the stored value derives from the index.
//   kg: 0 to 500 in 0.25 steps, stored as weightCentikg = index * KG_STEP_CENTI
//   reps: 1 to 50, index 0 is 1 rep
//   RIR: 0 to 5 in 0.5 steps, stored as rirHalves = index

export const KG_STEP_CENTI = 25;
export const KG_ITEMS = 2001;
export const REPS_ITEMS = 50;
export const RIR_ITEMS = 11;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Nearest kg item for a stored weight (round half up), clamped to the grid. */
export function kgIndex(weightCentikg: number): number {
  return clamp(Math.floor(weightCentikg / KG_STEP_CENTI + 0.5), 0, KG_ITEMS - 1);
}

/** Reps item for a rep count, clamped to 1..50 (index 0 is one rep). */
export function repsIndex(reps: number): number {
  return clamp(Math.round(reps), 1, REPS_ITEMS) - 1;
}

/** RIR item for a stored rirHalves value, clamped to 0..10. */
export function rirIndex(rirHalves: number): number {
  return clamp(Math.round(rirHalves), 0, RIR_ITEMS - 1);
}

/** At most `decimals` decimals, no trailing zero: 80, 82.25, 0.5. */
function trimmed(value: number, decimals: number): string {
  return String(Number(value.toFixed(decimals)));
}

/** Display text of a stored weight, without the unit (kg only): at most two decimals. */
export function formatKg(weightCentikg: number): string {
  return trimmed(weightCentikg / 100, 2);
}

/** Display text of a stored rirHalves value (reps in reserve): at most one decimal. */
export function formatRir(rirHalves: number): string {
  return trimmed(rirHalves / 2, 1);
}

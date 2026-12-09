import type { Session, SetEntry } from '../../db/schema';
import { divRound } from './rounding';
import { isCountableSet, type StatsBase } from './statsBase';
import { dayNumber } from './weeks';

// STAT-06: the average RIR per session and its headline (D-05, D-08, D-33). Pure: it folds the
// sessions of a StatsBase. Warm-ups and 0-rep sets are out; a session with no countable set has
// no point.

/** One session's mean RIR in exact tenths, placed at its stats date (never past today). */
export type AvgRirPoint = { session: Session; day: number; tenths: number };

export type AvgRir = {
  /** Range sessions with at least one countable set, oldest first. */
  points: AvgRirPoint[];
  /** The mean of the per-session means in tenths, or null with no point. */
  headlineTenths: number | null;
  /** The same over the window before the range; null when it is empty or has no point. */
  previousTenths: number | null;
};

type SessionMean = { point: AvgRirPoint; sumHalves: number; count: number };

/** The half-RIR sum and the count over the countable sets: integers, so the mean rounds once. */
function countableRirSums(sets: readonly Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>[]): {
  sumHalves: number;
  count: number;
} {
  let sumHalves = 0;
  let count = 0;
  for (const entry of sets) {
    if (!isCountableSet(entry)) continue;
    sumHalves += entry.rirHalves;
    count += 1;
  }
  return { sumHalves, count };
}

/**
 * One session's mean RIR in exact tenths, rounded half up once; null when it has no countable set
 * (D-01). The one per-session mean shared by the Stats card and the recap.
 */
export function meanRirTenths(
  sets: readonly Pick<SetEntry, 'kind' | 'reps' | 'rirHalves'>[],
): number | null {
  const { sumHalves, count } = countableRirSums(sets);
  if (count === 0) return null;
  // Mean RIR in tenths: (sum / 2 / count) * 10, rounded half up once.
  return divRound(10 * sumHalves, 2 * count);
}

function sessionMeans(base: StatsBase, weeks: readonly string[]): SessionMean[] {
  const inWindow = new Set(weeks);
  const means: SessionMean[] = [];
  for (const facts of base.sessions) {
    if (!inWindow.has(facts.week)) continue;
    const { sumHalves, count } = countableRirSums(facts.sets);
    if (count === 0) continue;
    means.push({
      point: {
        session: facts.session,
        day: dayNumber(facts.date),
        tenths: divRound(10 * sumHalves, 2 * count),
      },
      sumHalves,
      count,
    });
  }
  return means;
}

function gcd(a: bigint, b: bigint): bigint {
  return b === 0n ? a : gcd(b, a % b);
}

/**
 * The mean of the per-session means in tenths of RIR, rounded half up once. The session means are
 * added as exact fractions (BigInt), so a mean that lands on a half tenth rounds up whatever the
 * session sizes. Null with no session.
 */
function meanOfMeansTenths(means: readonly SessionMean[]): number | null {
  if (means.length === 0) return null;
  // Sum of sumHalves / count, in halves of RIR, as the fraction num / den.
  let num = 0n;
  let den = 1n;
  for (const { sumHalves, count } of means) {
    num = num * BigInt(count) + BigInt(sumHalves) * den;
    den *= BigInt(count);
    const divisor = gcd(num, den);
    num /= divisor;
    den /= divisor;
  }
  // tenths = 10 * (num / den) / 2 / n = 5 * num / (den * n)
  const top = 5n * num;
  const bottom = den * BigInt(means.length);
  return Number((2n * top + bottom) / (2n * bottom));
}

/**
 * The average RIR per session over the range and the window before it (STAT-06). A session dated
 * after today counts at today (the base already moved it there).
 */
export function avgRir(base: StatsBase): AvgRir {
  const current = sessionMeans(base, base.range.weeks);
  const previous =
    base.range.previousWeeks === null ? [] : sessionMeans(base, base.range.previousWeeks);
  return {
    points: current.map((entry) => entry.point),
    headlineTenths: meanOfMeansTenths(current),
    previousTenths: meanOfMeansTenths(previous),
  };
}

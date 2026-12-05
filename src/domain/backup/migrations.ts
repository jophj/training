import { sessionDurationSeconds } from '../session/sessionClock';
import { CURRENT_FORMAT_VERSION } from './format';

/** Upgrades a raw backup object by exactly one formatVersion. */
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Version 1 -> 2: adds sessions[].durationSeconds, whole seconds from startedAt to endedAt for a
 * finished session and null otherwise. Runs on raw, unvalidated data: anything malformed passes
 * through unchanged for the strict schema to reject. Builds new objects (spread copies own keys
 * only) and never mutates the input.
 */
const addSessionDuration: Migration = (raw) => {
  const { sessions } = raw;
  if (!Array.isArray(sessions)) return { ...raw };
  return {
    ...raw,
    sessions: sessions.map((session: unknown) => {
      if (!isPlainObject(session)) return session;
      const { status, startedAt, endedAt } = session;
      const finished =
        status === 'finished' &&
        typeof startedAt === 'number' &&
        Number.isFinite(startedAt) &&
        typeof endedAt === 'number' &&
        Number.isFinite(endedAt);
      return {
        ...session,
        durationSeconds: finished ? sessionDurationSeconds(startedAt, endedAt) : null,
      };
    }),
  };
};

/**
 * Key n upgrades a file at formatVersion n to n + 1. Key 1 upgrades formatVersion 1 to 2 by adding
 * sessions[].durationSeconds.
 *
 * D-07 (costly, settled): every format change bumps CURRENT_FORMAT_VERSION, adds `MIGRATIONS[n]`
 * here and adds a fixture-based test that imports a file of the old version.
 */
export const MIGRATIONS: Record<number, Migration> = { 1: addSessionDuration };

/**
 * Runs the chain one step at a time from `raw.formatVersion` to `to`, each step exactly once and
 * in order. A file already at the target is returned unchanged. A missing step throws.
 */
export function migrateToCurrent(
  raw: Record<string, unknown>,
  to: number = CURRENT_FORMAT_VERSION,
  registry: Record<number, Migration> = MIGRATIONS,
): Record<string, unknown> {
  let current = raw;
  let version = raw.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw new Error('formatVersion is not an integer');
  }
  while (version < to) {
    const step = Object.hasOwn(registry, version) ? registry[version] : undefined;
    if (!step) {
      throw new Error(`No migration from formatVersion ${version} to ${version + 1}`);
    }
    current = { ...step(current), formatVersion: version + 1 };
    version += 1;
  }
  return current;
}

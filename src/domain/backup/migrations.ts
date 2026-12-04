import { CURRENT_FORMAT_VERSION } from './format';

/** Upgrades a raw backup object by exactly one formatVersion. */
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * Key n upgrades a file at formatVersion n to n + 1.
 *
 * Empty while the current version is 1. D-07 (costly, settled): every format change bumps
 * CURRENT_FORMAT_VERSION, adds `MIGRATIONS[n]` here and adds a fixture-based test that imports a
 * file of the old version.
 */
export const MIGRATIONS: Record<number, Migration> = {};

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

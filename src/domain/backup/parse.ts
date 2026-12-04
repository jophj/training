import { BackupSchema, type BackupV1, CURRENT_FORMAT_VERSION } from './format';
import { migrateToCurrent } from './migrations';

export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

export type ImportRejection = 'too_large' | 'not_json' | 'wrong_app' | 'too_new' | 'invalid';

/** Size gate, run on the file size before the file is read. */
export function checkImportSize(bytes: number): ImportRejection | null {
  return bytes > MAX_IMPORT_BYTES ? 'too_large' : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Turns the text of an import file into a validated backup. Pure: gates run in order (JSON, app,
 * version, migrations, schema) and a rejection means the caller leaves current data untouched.
 * Plain JSON.parse only: no reviver, no eval, and the parsed value is never merged into another
 * object (a `__proto__` key stays an own property of the parsed object).
 */
export function parseBackup(
  text: string,
): { ok: true; backup: BackupV1 } | { ok: false; reason: ImportRejection } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not_json' };
  }

  if (!isPlainObject(raw) || raw.app !== 'training') {
    return { ok: false, reason: 'wrong_app' };
  }

  const version = raw.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'invalid' };
  }
  if (version > CURRENT_FORMAT_VERSION) {
    return { ok: false, reason: 'too_new' };
  }

  let migrated: Record<string, unknown>;
  try {
    migrated = migrateToCurrent(raw);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  const result = BackupSchema.safeParse(migrated);
  if (!result.success) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true, backup: result.data };
}

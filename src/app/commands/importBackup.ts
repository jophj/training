import { readAllData, replaceAllData } from '../../db/backupRepo';
import type { TrainingDb } from '../../db/schema';
import type { BackupV1 } from '../../domain/backup/format';
import { buildBackup, flattenBackup, toBackupJson } from '../../domain/backup/serialize';

export type ImportOutcome =
  | { ok: true; sessions: number }
  | { ok: false; reason: 'active_session' | 'snapshot_failed' | 'write_failed' };

export interface ImportDeps {
  /** Saves the current data before it is replaced; a rejection stops the import (D-08). */
  writeSnapshot: (json: string, at: Date) => Promise<void>;
  /** Runs once after a successful import (01-14 triggers the rolling backup here). */
  afterImport?: () => void;
  now?: () => number;
}

/**
 * Replaces all data with a validated backup. Order: refuse while a session is active (D-09),
 * save a snapshot of the current data (D-08), then replace in one transaction. Every failure
 * path returns an outcome and leaves the current data as it was. Logs carry no payloads.
 */
export async function importBackup(
  database: TrainingDb,
  backup: BackupV1,
  deps: ImportDeps,
): Promise<ImportOutcome> {
  const now = deps.now ?? Date.now;

  const active = await database.sessions.where('status').equals('active').count();
  if (active > 0) {
    return { ok: false, reason: 'active_session' };
  }

  try {
    const exportedAt = now();
    const json = toBackupJson(
      buildBackup(await readAllData(database), {
        exportedAt,
        appVersion: __APP_VERSION__,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    );
    await deps.writeSnapshot(json, new Date(exportedAt));
  } catch {
    console.warn('Import stopped: the pre-import snapshot could not be written.');
    return { ok: false, reason: 'snapshot_failed' };
  }

  try {
    await replaceAllData(database, flattenBackup(backup));
  } catch {
    console.warn('Import stopped: the replace transaction failed and was rolled back.');
    return { ok: false, reason: 'write_failed' };
  }

  try {
    deps.afterImport?.();
  } catch {
    console.warn('The after-import hook failed; the import itself completed.');
  }
  return { ok: true, sessions: backup.sessions.length };
}

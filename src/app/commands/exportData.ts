import { readAllData } from '../../db/backupRepo';
import type { TrainingDb } from '../../db/schema';
import { exportName } from '../../domain/backup/names';
import { buildBackup, toBackupJson } from '../../domain/backup/serialize';

export interface ExportResult {
  fileName: string;
  json: string;
}

/** Reads every data table in one snapshot and renders the versioned export file. */
export async function exportData(
  database: TrainingDb,
  now: () => number = Date.now,
): Promise<ExportResult> {
  const data = await readAllData(database);
  const exportedAt = now();
  const backup = buildBackup(data, {
    exportedAt,
    appVersion: __APP_VERSION__,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return { fileName: exportName(new Date(exportedAt)), json: toBackupJson(backup) };
}

import type { TrainingDb } from '../../db/schema';
import { backupName, toPrune } from '../../domain/backup/names';
import type { BackupFolderPort } from '../../platform/backupFolder';
import { exportData } from '../commands/exportData';

/** Newest rolling backups kept in the folder (D-04). */
export const KEEP_BACKUPS = 14;

export interface FlushResult {
  fileName: string;
  bytes: number;
  pruned: string[];
}

/**
 * Writes today's rolling backup (D-04, D-05): the exact manual-export text (read through
 * exportData, so the header fields and the one-transaction snapshot are the same), one file per
 * local day overwritten within the day, then removes the oldest backups beyond the newest 14.
 *
 * Returns null and writes nothing while no folder is chosen (D-02: no app-private fallback).
 * A write failure throws; the caller (the 01-14 scheduler) decides what to record. Pruning is
 * best effort: the backup is already safe, and the next flush prunes again.
 */
export async function flushBackup(
  database: TrainingDb,
  port: BackupFolderPort,
  now: Date,
): Promise<FlushResult | null> {
  const uri = (await database.meta.get('backupFolderUri'))?.value;
  if (typeof uri !== 'string' || uri === '') return null;

  const { json } = await exportData(database, () => now.getTime());
  const fileName = backupName(now);
  const { bytes } = await port.write(uri, fileName, json);

  const pruned: string[] = [];
  try {
    const files = await port.list(uri);
    const stale = toPrune(
      files.map((file) => file.name),
      KEEP_BACKUPS,
    ).filter((name) => name !== fileName);
    for (const name of stale) {
      await port.remove(uri, name);
      pruned.push(name);
    }
  } catch {
    console.warn('Old backups could not be pruned.');
  }

  await database.transaction('rw', database.meta, async () => {
    await database.meta.put({ key: 'lastBackupAt', value: now.getTime() });
    await database.meta.delete('backupLastError');
  });
  return { fileName, bytes, pruned };
}

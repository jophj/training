import { Capacitor } from '@capacitor/core';
import type { TrainingDb } from '../db/schema';
import { snapshotName } from '../domain/backup/names';
import { downloadText } from './fileExport';

export const SNAPSHOT_DIR = 'snapshots';

/**
 * Stored as meta.lastSnapshotRef: names the exact file the last snapshot wrote. The 'folder'
 * location is written by 01-14 when a backup folder is set.
 */
export type SnapshotRef = {
  location: 'private' | 'folder' | 'download';
  fileName: string;
  folderName: string | null;
};

async function recordSnapshot(database: TrainingDb, at: Date, ref: SnapshotRef): Promise<void> {
  await database.transaction('rw', database.meta, async () => {
    await database.meta.bulkPut([
      { key: 'lastSnapshotAt', value: at.getTime() },
      { key: 'lastSnapshotRef', value: ref },
    ]);
  });
}

/**
 * Saves the current data before an import replaces it. Web (D-16): a browser download made
 * before the replace. Android with no backup folder (D-08): app-private storage. A native
 * failure rejects and leaves both meta rows unchanged, which stops the import.
 */
export async function writePreImportSnapshot(
  database: TrainingDb,
  json: string,
  at: Date,
): Promise<void> {
  const fileName = snapshotName(at);

  if (!Capacitor.isNativePlatform()) {
    downloadText(fileName, json);
    await recordSnapshot(database, at, { location: 'download', fileName, folderName: null });
    return;
  }

  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  await Filesystem.writeFile({
    path: `${SNAPSHOT_DIR}/${fileName}`,
    data: json,
    directory: Directory.Data,
    encoding: Encoding.UTF8,
    recursive: true,
  });
  await recordSnapshot(database, at, { location: 'private', fileName, folderName: null });
}

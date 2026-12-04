import { Capacitor } from '@capacitor/core';
import type { TrainingDb } from '../db/schema';
import { snapshotName, toPruneSnapshots } from '../domain/backup/names';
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

  // Retention is best effort: the snapshot is already written and recorded, so a listing or
  // delete failure must not stop the import. The file just written is never a deletion target.
  try {
    const { files } = await Filesystem.readdir({ path: SNAPSHOT_DIR, directory: Directory.Data });
    const stale = toPruneSnapshots(files.map((file) => file.name)).filter(
      (name) => name !== fileName,
    );
    for (const name of stale) {
      await Filesystem.deleteFile({ path: `${SNAPSHOT_DIR}/${name}`, directory: Directory.Data });
    }
  } catch {
    console.warn('Old pre-import copies could not be pruned.');
  }
}

export type ShareSnapshotResult = 'shared' | 'cancelled' | 'none' | 'missing' | 'in_folder';

function isShareCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
}

function isSnapshotRef(value: unknown): value is SnapshotRef {
  if (typeof value !== 'object' || value === null) return false;
  const ref = value as Record<string, unknown>;
  return (
    (ref.location === 'private' || ref.location === 'folder' || ref.location === 'download') &&
    typeof ref.fileName === 'string'
  );
}

/**
 * Opens the share sheet for the pre-import copy recorded in meta.lastSnapshotRef, and only for
 * that exact file: it never lists the directory to find a newest file. A recorded file that is
 * gone returns 'missing'; a copy in the user's backup folder returns 'in_folder' (the user
 * already has it there); no record, or a web download, returns 'none'.
 */
export async function shareLastSnapshot(database: TrainingDb): Promise<ShareSnapshotResult> {
  if (!Capacitor.isNativePlatform()) return 'none';

  const ref = (await database.meta.get('lastSnapshotRef'))?.value;
  if (!isSnapshotRef(ref)) return 'none';
  if (ref.location === 'folder') return 'in_folder';
  if (ref.location !== 'private') return 'none';

  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const path = `${SNAPSHOT_DIR}/${ref.fileName}`;
  try {
    await Filesystem.stat({ path, directory: Directory.Data });
  } catch {
    return 'missing';
  }

  // Share only reads files from the cache folder, so the exact file is copied there first.
  const { uri } = await Filesystem.copy({
    from: path,
    directory: Directory.Data,
    to: ref.fileName,
    toDirectory: Directory.Cache,
  });
  try {
    await Share.share({ files: [uri] });
    return 'shared';
  } catch (error) {
    if (isShareCancelled(error)) return 'cancelled';
    throw error;
  }
}

import type { BackupFolderFile, BackupFolderPort } from '../../platform/backupFolder';

// The same two patterns as BackupFolderPlugin.java: the fake refuses any other name, like the
// native side does (D-04).
const OWN_NAME =
  /^(training-backup-\d{4}-\d{2}-\d{2}|training-pre-import-\d{4}-\d{2}-\d{2}-\d{6})\.json$/;

export interface FakePort extends BackupFolderPort {
  /** Makes the next write reject once. */
  failNextWrite(): void;
  /** Simulates a revoked permission or a deleted folder: status becomes 'unavailable'. */
  dropPermission(): void;
  /** The folder the next pick() returns. */
  setNextPick(pick: { uri: string; name: string } | null): void;
  /** Seeds a file as if it were already in the folder (any name, including unrelated ones). */
  seed(uri: string, fileName: string, text: string): void;
  /** File names in a folder, sorted. */
  names(uri: string): string[];
  /** File text, or undefined when absent. */
  read(uri: string, fileName: string): string | undefined;
  released: string[];
}

/** In-memory BackupFolderPort: a Map of folder uri to file name to text. */
export function createFakePort(supported = true): FakePort {
  const folders = new Map<string, Map<string, { text: string; lastModified: number }>>();
  const dropped = new Set<string>();
  let nextPick: { uri: string; name: string } | null = {
    uri: 'content://fake/tree/Training',
    name: 'Training',
  };
  let failWrite = false;
  let clock = 0;
  const released: string[] = [];

  function folder(uri: string) {
    let files = folders.get(uri);
    if (!files) {
      files = new Map();
      folders.set(uri, files);
    }
    return files;
  }

  function requireAvailable(uri: string) {
    if (dropped.has(uri)) throw new Error('The folder is unavailable.');
  }

  return {
    released,
    isSupported: () => supported,
    async pick() {
      if (nextPick) {
        dropped.delete(nextPick.uri);
        folder(nextPick.uri);
      }
      return nextPick;
    },
    async status(uri) {
      return dropped.has(uri) || !folders.has(uri) ? 'unavailable' : 'ok';
    },
    async write(uri, fileName, text) {
      requireAvailable(uri);
      if (!OWN_NAME.test(fileName)) throw new Error('The backup could not be written.');
      if (failWrite) {
        failWrite = false;
        throw new Error('The backup could not be written.');
      }
      clock += 1;
      folder(uri).set(fileName, { text, lastModified: clock });
      return { bytes: new TextEncoder().encode(text).length };
    },
    async list(uri) {
      requireAvailable(uri);
      const files: BackupFolderFile[] = [];
      for (const [name, file] of folder(uri)) {
        if (OWN_NAME.test(name)) {
          files.push({
            name,
            size: new TextEncoder().encode(file.text).length,
            lastModified: file.lastModified,
          });
        }
      }
      return files;
    },
    async remove(uri, fileName) {
      requireAvailable(uri);
      if (!OWN_NAME.test(fileName)) throw new Error('The file could not be removed.');
      folder(uri).delete(fileName);
    },
    async release(uri) {
      released.push(uri);
    },
    failNextWrite() {
      failWrite = true;
    },
    dropPermission() {
      for (const uri of folders.keys()) dropped.add(uri);
    },
    setNextPick(pick) {
      nextPick = pick;
    },
    seed(uri, fileName, text) {
      clock += 1;
      folder(uri).set(fileName, { text, lastModified: clock });
    },
    names(uri) {
      return [...folder(uri).keys()].sort();
    },
    read(uri, fileName) {
      return folders.get(uri)?.get(fileName)?.text;
    },
  };
}

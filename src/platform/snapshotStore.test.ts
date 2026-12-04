import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakePort, type FakePort } from '../app/backup/fakePort';
import { bootDatabase } from '../db/boot';
import { createDb, type TrainingDb } from '../db/schema';

const isNativePlatform = vi.fn();
const downloadText = vi.fn();
const share = vi.fn();

// In-memory Capacitor Filesystem: files keyed by "<directory>/<path>".
const files = new Map<string, string>();
const key = (directory: string, path: string) => `${directory}/${path}`;

const writeFile = vi.fn(async (options: { path: string; data: string; directory: string }) => {
  files.set(key(options.directory, options.path), options.data);
  return { uri: `file://${key(options.directory, options.path)}` };
});
const readdir = vi.fn(async (options: { path: string; directory: string }) => {
  const prefix = `${key(options.directory, options.path)}/`;
  return {
    files: [...files.keys()]
      .filter((name) => name.startsWith(prefix) && !name.slice(prefix.length).includes('/'))
      .map((name) => ({ name: name.slice(prefix.length), type: 'file' as const })),
  };
});
const deleteFile = vi.fn(async (options: { path: string; directory: string }) => {
  files.delete(key(options.directory, options.path));
});
const stat = vi.fn(async (options: { path: string; directory: string }) => {
  if (!files.has(key(options.directory, options.path))) {
    throw new Error('File does not exist');
  }
  return { type: 'file', size: 1, mtime: 0, uri: `file://${key(options.directory, options.path)}` };
});
const copy = vi.fn(
  async (options: { from: string; to: string; directory: string; toDirectory?: string }) => {
    const source = files.get(key(options.directory, options.from));
    if (source === undefined) throw new Error('File does not exist');
    const toDirectory = options.toDirectory ?? options.directory;
    files.set(key(toDirectory, options.to), source);
    return { uri: `file://${key(toDirectory, options.to)}` };
  },
);

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => isNativePlatform() } }));
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: {
    writeFile: (options: never) => writeFile(options),
    readdir: (options: never) => readdir(options),
    deleteFile: (options: never) => deleteFile(options),
    stat: (options: never) => stat(options),
    copy: (options: never) => copy(options),
  },
  Directory: { Data: 'DATA', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: (options: unknown) => share(options) } }));
// The backup folder port, delegated to a per-test in-memory fake (same pattern as BackupSection).
const holder = vi.hoisted(() => ({ port: null as unknown as FakePort }));
vi.mock('./backupFolder', () => {
  const delegate =
    (name: keyof FakePort) =>
    (...args: unknown[]) =>
      (holder.port[name] as (...a: unknown[]) => unknown)(...args);
  return {
    backupFolder: {
      isSupported: delegate('isSupported'),
      pick: delegate('pick'),
      status: delegate('status'),
      write: delegate('write'),
      list: delegate('list'),
      remove: delegate('remove'),
      release: delegate('release'),
    },
  };
});
vi.mock('./fileExport', () => ({
  downloadText: (...args: unknown[]) => downloadText(...args),
}));

import {
  SNAPSHOT_DIR,
  type SnapshotRef,
  shareLastSnapshot,
  writePreImportSnapshot,
} from './snapshotStore';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`snapshot-test-${crypto.randomUUID()}`);
  opened.push(database);
  await bootDatabase(database, () => new Date(2026, 11, 4, 18, 0).getTime());
  return database;
}

beforeEach(() => {
  holder.port = createFakePort();
  files.clear();
  isNativePlatform.mockReturnValue(true);
  share.mockResolvedValue({ activityType: 'x' });
});

afterEach(async () => {
  vi.clearAllMocks();
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

const at = (hour: number, minute = 0, second = 0) => new Date(2026, 11, 4, hour, minute, second);
const nameAt = (hour: number, minute = 0, second = 0) =>
  `training-pre-import-2026-12-04-${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}${String(second).padStart(2, '0')}.json`;
const privateFile = (name: string) => key('DATA', `${SNAPSHOT_DIR}/${name}`);

async function metaValue(database: TrainingDb, name: 'lastSnapshotAt' | 'lastSnapshotRef') {
  return (await database.meta.get(name))?.value;
}

describe('writePreImportSnapshot on Android (no backup folder)', () => {
  it('writes the snapshot to app-private storage and sets lastSnapshotAt and lastSnapshotRef', async () => {
    const database = await freshDb();

    await writePreImportSnapshot(database, '{"a":1}\n', at(18, 42, 5));

    expect(files.get(privateFile(nameAt(18, 42, 5)))).toBe('{"a":1}\n');
    expect(writeFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: `${SNAPSHOT_DIR}/${nameAt(18, 42, 5)}`,
        directory: 'DATA',
        recursive: true,
      }),
    );
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18, 42, 5).getTime());
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'private',
      fileName: nameAt(18, 42, 5),
      folderName: null,
    });
    expect(downloadText).not.toHaveBeenCalled();
  });

  it('keeps only the newest 3 snapshots and never touches other files', async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(8)), 'old1');
    files.set(privateFile(nameAt(9)), 'old2');
    files.set(privateFile(nameAt(10)), 'old3');
    files.set(privateFile(nameAt(11)), 'old4');
    files.set(privateFile('training-backup-2026-12-01.json'), 'rolling');
    files.set(privateFile('notes.txt'), 'other');
    files.set(key('DATA', 'unrelated.json'), 'outside');

    await writePreImportSnapshot(database, 'new', at(12));

    const left = [...files.keys()].filter((name) => name.startsWith(privateFile('')));
    expect(left.sort()).toEqual(
      [
        privateFile(nameAt(10)),
        privateFile(nameAt(11)),
        privateFile(nameAt(12)),
        privateFile('notes.txt'),
        privateFile('training-backup-2026-12-01.json'),
      ].sort(),
    );
    expect(files.get(key('DATA', 'unrelated.json'))).toBe('outside');
  });

  it('never deletes the snapshot it just wrote, even when the clock went backwards', async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(15)), 'future1');
    files.set(privateFile(nameAt(16)), 'future2');
    files.set(privateFile(nameAt(17)), 'future3');

    await writePreImportSnapshot(database, 'new', at(9));

    expect(files.get(privateFile(nameAt(9)))).toBe('new');
  });

  it('rejects when the write fails and leaves lastSnapshotAt and lastSnapshotRef unchanged', async () => {
    const database = await freshDb();
    await database.meta.bulkPut([
      { key: 'lastSnapshotAt', value: 123 },
      { key: 'lastSnapshotRef', value: { location: 'private', fileName: 'x', folderName: null } },
    ]);
    writeFile.mockRejectedValueOnce(new Error('disk full'));

    await expect(writePreImportSnapshot(database, '{}', at(18))).rejects.toThrow('disk full');

    expect(await metaValue(database, 'lastSnapshotAt')).toBe(123);
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'private',
      fileName: 'x',
      folderName: null,
    });
  });

  it('still resolves when pruning fails after the snapshot was written', async () => {
    const database = await freshDb();
    readdir.mockRejectedValueOnce(new Error('listing failed'));

    await expect(writePreImportSnapshot(database, '{}', at(18))).resolves.toBeUndefined();

    expect(files.has(privateFile(nameAt(18)))).toBe(true);
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18).getTime());
  });
});

const FOLDER = 'content://fake/tree/Training';

async function chooseFolder(database: TrainingDb) {
  await holder.port.pick();
  await database.meta.bulkPut([
    { key: 'backupFolderUri', value: FOLDER },
    { key: 'backupFolderName', value: 'Training' },
  ]);
}

describe('writePreImportSnapshot on Android with a backup folder (D-08)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('writes the snapshot into the folder and records it there', async () => {
    const database = await freshDb();
    await chooseFolder(database);

    await writePreImportSnapshot(database, '{"a":1}\n', at(18, 42, 5));

    expect(holder.port.read(FOLDER, nameAt(18, 42, 5))).toBe('{"a":1}\n');
    expect(writeFile).not.toHaveBeenCalled();
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18, 42, 5).getTime());
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'folder',
      fileName: nameAt(18, 42, 5),
      folderName: 'Training',
    });
  });

  it('keeps the newest 3 snapshots in the folder and never removes backups or other files', async () => {
    const database = await freshDb();
    await chooseFolder(database);
    holder.port.seed(FOLDER, nameAt(8), 'old1');
    holder.port.seed(FOLDER, nameAt(9), 'old2');
    holder.port.seed(FOLDER, nameAt(10), 'old3');
    holder.port.seed(FOLDER, nameAt(11), 'old4');
    holder.port.seed(FOLDER, 'training-backup-2026-11-01.json', 'rolling1');
    holder.port.seed(FOLDER, 'training-backup-2026-12-03.json', 'rolling2');
    holder.port.seed(FOLDER, 'notes.txt', 'other');

    await writePreImportSnapshot(database, 'new', at(12));

    expect(holder.port.names(FOLDER)).toEqual(
      [
        nameAt(10),
        nameAt(11),
        nameAt(12),
        'notes.txt',
        'training-backup-2026-11-01.json',
        'training-backup-2026-12-03.json',
      ].sort(),
    );
  });

  it('falls back to app-private storage when the folder write fails, and still resolves', async () => {
    const database = await freshDb();
    await chooseFolder(database);
    holder.port.failNextWrite();

    await expect(writePreImportSnapshot(database, 'data', at(18))).resolves.toBeUndefined();

    expect(holder.port.names(FOLDER)).toEqual([]);
    expect(files.get(privateFile(nameAt(18)))).toBe('data');
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18).getTime());
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'private',
      fileName: nameAt(18),
      folderName: null,
    });
  });

  it('uses app-private storage when the stored folder is unavailable', async () => {
    const database = await freshDb();
    await chooseFolder(database);
    holder.port.dropPermission();

    await writePreImportSnapshot(database, 'data', at(18));

    expect(files.get(privateFile(nameAt(18)))).toBe('data');
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'private',
      fileName: nameAt(18),
      folderName: null,
    });
  });

  it('still resolves when pruning the folder fails after the snapshot was written', async () => {
    const database = await freshDb();
    await chooseFolder(database);
    holder.port.list = async () => {
      throw new Error('listing failed');
    };

    await expect(writePreImportSnapshot(database, 'data', at(18))).resolves.toBeUndefined();

    expect(holder.port.read(FOLDER, nameAt(18))).toBe('data');
    expect(writeFile).not.toHaveBeenCalled();
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18).getTime());
  });
});

describe('writePreImportSnapshot on the web (D-16)', () => {
  beforeEach(() => {
    isNativePlatform.mockReturnValue(false);
  });

  it('downloads the snapshot before resolving and records the download', async () => {
    const database = await freshDb();

    await writePreImportSnapshot(database, '{"a":1}\n', at(18, 42, 5));

    expect(downloadText).toHaveBeenCalledWith(nameAt(18, 42, 5), '{"a":1}\n');
    expect(writeFile).not.toHaveBeenCalled();
    expect(await metaValue(database, 'lastSnapshotAt')).toBe(at(18, 42, 5).getTime());
    expect(await metaValue(database, 'lastSnapshotRef')).toEqual({
      location: 'download',
      fileName: nameAt(18, 42, 5),
      folderName: null,
    });
  });

  it('downloads even when a folder uri is stored (the folder exists only on Android)', async () => {
    const database = await freshDb();
    await chooseFolder(database);

    await writePreImportSnapshot(database, 'data', at(18));

    expect(downloadText).toHaveBeenCalledWith(nameAt(18), 'data');
    expect(holder.port.names(FOLDER)).toEqual([]);
  });

  it('rejects and records nothing when the download cannot be started', async () => {
    const database = await freshDb();
    downloadText.mockImplementationOnce(() => {
      throw new Error('blocked');
    });

    await expect(writePreImportSnapshot(database, '{}', at(18))).rejects.toThrow('blocked');

    expect(await metaValue(database, 'lastSnapshotAt')).toBeUndefined();
    expect(await metaValue(database, 'lastSnapshotRef')).toBeUndefined();
  });
});

describe('shareLastSnapshot', () => {
  async function recordRef(database: TrainingDb, ref: SnapshotRef) {
    await database.meta.put({ key: 'lastSnapshotRef', value: ref });
  }

  it("returns 'none' when no snapshot reference is recorded", async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(9)), 'orphan');

    await expect(shareLastSnapshot(database)).resolves.toBe('none');
    expect(share).not.toHaveBeenCalled();
  });

  it('copies exactly the recorded file to the cache folder and opens the share sheet', async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(9)), 'recorded');
    // A file with a newer-looking name that is NOT the recorded one must never be shared.
    files.set(privateFile(nameAt(17)), 'newer-looking');
    await recordRef(database, { location: 'private', fileName: nameAt(9), folderName: null });

    await expect(shareLastSnapshot(database)).resolves.toBe('shared');

    expect(copy).toHaveBeenCalledTimes(1);
    expect(copy).toHaveBeenCalledWith(
      expect.objectContaining({
        from: `${SNAPSHOT_DIR}/${nameAt(9)}`,
        directory: 'DATA',
        to: nameAt(9),
        toDirectory: 'CACHE',
      }),
    );
    expect(files.get(key('CACHE', nameAt(9)))).toBe('recorded');
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ files: [`file://${key('CACHE', nameAt(9))}`] }),
    );
    expect(readdir).not.toHaveBeenCalled();
  });

  it("returns 'missing' and shares nothing when the recorded file was deleted, even next to another snapshot", async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(17)), 'another snapshot');
    await recordRef(database, { location: 'private', fileName: nameAt(9), folderName: null });

    await expect(shareLastSnapshot(database)).resolves.toBe('missing');

    expect(share).not.toHaveBeenCalled();
    expect(copy).not.toHaveBeenCalled();
    expect(readdir).not.toHaveBeenCalled();
  });

  it("returns 'in_folder' for a copy in the user's backup folder and shares nothing", async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(9)), 'private copy');
    await recordRef(database, {
      location: 'folder',
      fileName: nameAt(9),
      folderName: 'Training backups',
    });

    await expect(shareLastSnapshot(database)).resolves.toBe('in_folder');

    expect(share).not.toHaveBeenCalled();
    expect(copy).not.toHaveBeenCalled();
  });

  it("returns 'cancelled' when the user closes the share sheet", async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(9)), 'recorded');
    await recordRef(database, { location: 'private', fileName: nameAt(9), folderName: null });
    share.mockRejectedValueOnce(new Error('Share canceled'));

    await expect(shareLastSnapshot(database)).resolves.toBe('cancelled');
  });

  it('rethrows a share failure that is not a cancel', async () => {
    const database = await freshDb();
    files.set(privateFile(nameAt(9)), 'recorded');
    await recordRef(database, { location: 'private', fileName: nameAt(9), folderName: null });
    share.mockRejectedValueOnce(new Error('Activity not found'));

    await expect(shareLastSnapshot(database)).rejects.toThrow('Activity not found');
  });

  it("returns 'none' on the web, where the snapshot is already a download", async () => {
    const database = await freshDb();
    isNativePlatform.mockReturnValue(false);
    await recordRef(database, { location: 'download', fileName: nameAt(9), folderName: null });

    await expect(shareLastSnapshot(database)).resolves.toBe('none');
    expect(share).not.toHaveBeenCalled();
  });
});

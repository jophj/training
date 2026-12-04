import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../../db/schema';
import { BACKUP_RE } from '../../domain/backup/names';
import { parseBackup } from '../../domain/backup/parse';
import { createFakePort } from './fakePort';
import { flushBackup } from './flush';

const FOLDER = 'content://fake/tree/Training';
const NOW = new Date(2026, 11, 4, 18, 42, 5);
const TODAY_FILE = 'training-backup-2026-12-04.json';

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`flush-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}

async function chooseFolder(database: TrainingDb) {
  await database.meta.bulkPut([
    { key: 'backupFolderUri', value: FOLDER },
    { key: 'backupFolderName', value: 'Training' },
  ]);
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

describe('flushBackup', () => {
  it('writes today’s file in the export format and records lastBackupAt', async () => {
    const database = freshDb();
    await chooseFolder(database);
    await database.meta.put({ key: 'backupLastError', value: 'x' });
    const port = createFakePort();

    const result = await flushBackup(database, port, NOW);

    expect(result?.fileName).toBe(TODAY_FILE);
    expect(port.names(FOLDER)).toEqual([TODAY_FILE]);
    const text = port.read(FOLDER, TODAY_FILE) ?? '';
    expect(result?.bytes).toBe(new TextEncoder().encode(text).length);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    expect((await database.meta.get('lastBackupAt'))?.value).toBe(NOW.getTime());
    expect(await database.meta.get('backupLastError')).toBeUndefined();
  });

  it('overwrites the same day’s file instead of adding a second one', async () => {
    const database = freshDb();
    await chooseFolder(database);
    const port = createFakePort();
    port.seed(FOLDER, TODAY_FILE, 'x'.repeat(10_000));

    await flushBackup(database, port, NOW);

    expect(port.names(FOLDER)).toEqual([TODAY_FILE]);
    expect(port.read(FOLDER, TODAY_FILE)?.startsWith('x')).toBe(false);
    expect(parseBackup(port.read(FOLDER, TODAY_FILE) ?? '').ok).toBe(true);
  });

  it('keeps the newest 14 backups and every unrelated file', async () => {
    const database = freshDb();
    await chooseFolder(database);
    const port = createFakePort();
    const seeded: string[] = [];
    for (let day = 10; day < 26; day += 1) {
      const name = `training-backup-2026-11-${day}.json`;
      seeded.push(name);
      port.seed(FOLDER, name, '{}');
    }
    port.seed(FOLDER, 'notes.txt', 'keep me');
    port.seed(FOLDER, 'training-export-2026-11-01-0900.json', '{}');

    const result = await flushBackup(database, port, NOW);

    const names = port.names(FOLDER);
    const backups = names.filter((name) => BACKUP_RE.test(name));
    expect(backups).toHaveLength(14);
    expect(backups).toContain(TODAY_FILE);
    expect(backups).not.toContain(seeded[0]);
    expect(result?.pruned).toEqual(seeded.slice(0, 3));
    expect(names).toContain('notes.txt');
    expect(names).toContain('training-export-2026-11-01-0900.json');
    expect(port.read(FOLDER, 'notes.txt')).toBe('keep me');
  });

  it('writes nothing while no folder is chosen', async () => {
    const database = freshDb();
    const port = createFakePort();
    const write = vi.spyOn(port, 'write');

    expect(await flushBackup(database, port, NOW)).toBeNull();

    expect(write).not.toHaveBeenCalled();
    expect(port.names(FOLDER)).toEqual([]);
    expect(await database.meta.get('lastBackupAt')).toBeUndefined();
  });

  it('throws on a failed write and leaves lastBackupAt unchanged', async () => {
    const database = freshDb();
    await chooseFolder(database);
    await database.meta.put({ key: 'lastBackupAt', value: 123 });
    const port = createFakePort();
    port.failNextWrite();

    await expect(flushBackup(database, port, NOW)).rejects.toThrow();

    expect((await database.meta.get('lastBackupAt'))?.value).toBe(123);
    expect(port.names(FOLDER)).toEqual([]);
  });

  it('still records the backup when pruning fails', async () => {
    const database = freshDb();
    await chooseFolder(database);
    const port = createFakePort();
    vi.spyOn(port, 'list').mockRejectedValue(new Error('listing failed'));

    const result = await flushBackup(database, port, NOW);

    expect(result?.pruned).toEqual([]);
    expect((await database.meta.get('lastBackupAt'))?.value).toBe(NOW.getTime());
  });

  it('the fake port refuses names outside the two backup patterns (D-04)', async () => {
    const port = createFakePort();
    await expect(port.write(FOLDER, 'notes.txt', 'x')).rejects.toThrow();
    await expect(port.remove(FOLDER, '../x.json')).rejects.toThrow();
  });
});

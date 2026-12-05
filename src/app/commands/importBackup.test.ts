import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAllData, replaceAllData } from '../../db/backupRepo';
import { bootDatabase } from '../../db/boot';
import {
  createDb,
  DATA_TABLE_NAMES,
  type Exercise,
  type Session,
  type TrainingDb,
} from '../../db/schema';
import type { Backup } from '../../domain/backup/format';
import { parseBackup } from '../../domain/backup/parse';
import { buildBackup, flattenBackup, toBackupJson } from '../../domain/backup/serialize';
import { exportData } from './exportData';
import { importBackup } from './importBackup';

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`import-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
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

const FIXED_NOW = new Date(2026, 11, 4, 18, 42, 5).getTime();

function loadFixture(name: string): Backup {
  const text = readFileSync(new URL(`../../../fixtures/${name}`, import.meta.url), 'utf8');
  const parsed = parseBackup(text);
  if (!parsed.ok) throw new Error(`fixture ${name} must parse`);
  return parsed.backup;
}

function exercise(id: string): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`.toLowerCase(),
    equipment: null,
    primaryMuscle: 'back',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function session(id: string, status: Session['status']): Session {
  return {
    id,
    label: 'Pull',
    labelKey: 'pull',
    status,
    startedAt: FIXED_NOW - 3_600_000,
    endedAt: status === 'finished' ? FIXED_NOW - 600_000 : null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

/** A booted database holding one exercise, one finished session and a setting. */
async function populatedDb(): Promise<TrainingDb> {
  const database = freshDb();
  await bootDatabase(database, () => FIXED_NOW);
  await database.exercises.add(exercise('old-ex'));
  await database.sessions.add(session('old-se', 'finished'));
  await database.settings.put({ key: 'restSeconds', value: 90 });
  return database;
}

async function counts(database: TrainingDb): Promise<number[]> {
  return Promise.all(DATA_TABLE_NAMES.map((name) => database[name].count()));
}

const okSnapshot = () => vi.fn<(json: string, at: Date) => Promise<void>>().mockResolvedValue();

describe('importBackup', () => {
  it('replaces every data table with the file rows and leaves device-local meta unchanged', async () => {
    const database = await populatedDb();
    await database.meta.put({ key: 'backupFolderUri', value: 'content://folder' });
    const metaBefore = await database.meta.toArray();
    const sample = loadFixture('export-v1-sample.json');

    const outcome = await importBackup(database, sample, { writeSnapshot: okSnapshot() });

    expect(outcome).toEqual({ ok: true, sessions: 2 });
    expect(await database.exercises.get('old-ex')).toBeUndefined();
    expect(await database.sessions.get('old-se')).toBeUndefined();
    expect(await database.sessions.count()).toBe(2);
    expect(await database.sets.count()).toBe(6);
    expect(await database.settings.get('restSeconds')).toEqual({ key: 'restSeconds', value: 120 });
    expect(await database.meta.toArray()).toEqual(metaBefore);
    expect((await database.meta.get('firstLaunchAt'))?.value).toBe(FIXED_NOW);
    expect((await database.meta.get('backupFolderUri'))?.value).toBe('content://folder');
  });

  it('returns write_failed and keeps every previous row when the replace fails part-way', async () => {
    const database = await populatedDb();
    const before = await readAllData(database);
    const sample = loadFixture('export-v1-sample.json');
    // Built after validation: a duplicate primary key can only fail inside the transaction.
    const firstExercise = sample.exercises[0];
    if (!firstExercise) throw new Error('sample must hold an exercise');
    const duplicate: Backup = { ...sample, exercises: [firstExercise, firstExercise] };
    const afterImport = vi.fn();

    const outcome = await importBackup(database, duplicate, {
      writeSnapshot: okSnapshot(),
      afterImport,
    });

    expect(outcome).toEqual({ ok: false, reason: 'write_failed' });
    expect(await readAllData(database)).toEqual(before);
    expect(afterImport).not.toHaveBeenCalled();
  });

  it('rolls the transaction back when a late table fails after earlier tables were written', async () => {
    const database = await populatedDb();
    const before = await readAllData(database);
    const data = flattenBackup(loadFixture('export-v1-sample.json'));
    const [firstSession] = data.sessions;
    if (!firstSession) throw new Error('sample must hold a session');

    await expect(
      replaceAllData(database, { ...data, sessions: [firstSession, firstSession] }),
    ).rejects.toThrow();

    expect(await readAllData(database)).toEqual(before);
  });

  it('refuses while a session is active, never writes a snapshot and changes nothing (D-09)', async () => {
    const database = await populatedDb();
    await database.sessions.add(session('live', 'active'));
    const before = await readAllData(database);
    const writeSnapshot = okSnapshot();
    const afterImport = vi.fn();

    const outcome = await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot,
      afterImport,
    });

    expect(outcome).toEqual({ ok: false, reason: 'active_session' });
    expect(writeSnapshot).not.toHaveBeenCalled();
    expect(afterImport).not.toHaveBeenCalled();
    expect(await readAllData(database)).toEqual(before);
  });

  it('saves the current data as a snapshot before replacing it (D-08)', async () => {
    const database = await populatedDb();
    const seenDuringSnapshot: number[] = [];
    const writeSnapshot = vi.fn(async (json: string, _at: Date) => {
      // The snapshot runs while the old data is still in place.
      seenDuringSnapshot.push(await database.sessions.count());
      const parsed = parseBackup(json);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.backup.sessions.map((row) => row.id)).toEqual(['old-se']);
        expect(parsed.backup.exercises.map((row) => row.id)).toEqual(['old-ex']);
      }
    });

    const outcome = await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot,
    });

    expect(outcome.ok).toBe(true);
    expect(writeSnapshot).toHaveBeenCalledTimes(1);
    expect(writeSnapshot.mock.calls[0]?.[1]).toBeInstanceOf(Date);
    expect(seenDuringSnapshot).toEqual([1]);
    expect(await database.sessions.get('old-se')).toBeUndefined();
  });

  it('returns snapshot_failed and changes nothing when the snapshot cannot be written (D-08)', async () => {
    const database = await populatedDb();
    const before = await readAllData(database);
    const afterImport = vi.fn();
    const writeSnapshot = vi.fn().mockRejectedValue(new Error('disk full'));

    const outcome = await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot,
      afterImport,
    });

    expect(outcome).toEqual({ ok: false, reason: 'snapshot_failed' });
    expect(await readAllData(database)).toEqual(before);
    expect(afterImport).not.toHaveBeenCalled();
  });

  it('round-trips the sample: import, export, parse gives the same data', async () => {
    const database = freshDb();
    await bootDatabase(database, () => FIXED_NOW);
    const sample = loadFixture('export-v1-sample.json');

    await importBackup(database, sample, { writeSnapshot: okSnapshot() });
    const exported = parseBackup((await exportData(database, () => FIXED_NOW)).json);

    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    const info = { exportedAt: FIXED_NOW, appVersion: 'x', timezone: 'UTC' };
    const canonical = (backup: Backup) => toBackupJson(buildBackup(flattenBackup(backup), info));
    expect(canonical(exported.backup)).toBe(canonical(sample));
  });

  it('imports a formatVersion 1 file with durationSeconds filled from endedAt - startedAt', async () => {
    const database = freshDb();
    await bootDatabase(database, () => FIXED_NOW);

    const outcome = await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot: okSnapshot(),
    });

    expect(outcome).toEqual({ ok: true, sessions: 2 });
    const sessions = await database.sessions.toArray();
    expect(sessions).toHaveLength(2);
    expect(sessions.map((session) => session.durationSeconds)).toEqual([3600, 3600]);
  });

  it('importing the empty fixture over existing rows empties every data table and keeps meta', async () => {
    const database = await populatedDb();
    const metaBefore = await database.meta.toArray();
    expect((await counts(database)).some((count) => count > 0)).toBe(true);

    const outcome = await importBackup(database, loadFixture('export-v1-empty.json'), {
      writeSnapshot: okSnapshot(),
    });

    expect(outcome).toEqual({ ok: true, sessions: 0 });
    expect(await counts(database)).toEqual(DATA_TABLE_NAMES.map(() => 0));
    expect(await database.meta.toArray()).toEqual(metaBefore);
  });

  it('calls afterImport once after a successful import', async () => {
    const database = await populatedDb();
    const afterImport = vi.fn();

    await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot: okSnapshot(),
      afterImport,
    });

    expect(afterImport).toHaveBeenCalledTimes(1);
  });

  it('still reports success when the afterImport hook throws', async () => {
    const database = await populatedDb();
    const afterImport = vi.fn(() => {
      throw new Error('hook failed');
    });

    const outcome = await importBackup(database, loadFixture('export-v1-sample.json'), {
      writeSnapshot: okSnapshot(),
      afterImport,
    });

    expect(outcome).toEqual({ ok: true, sessions: 2 });
  });
});

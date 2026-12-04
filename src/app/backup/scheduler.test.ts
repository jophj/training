import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../../db/schema';
import { createFakePort, type FakePort } from './fakePort';
import { type BackupScheduler, createBackupScheduler } from './scheduler';

const FOLDER = 'content://fake/tree/Training';
const NOW = new Date(2026, 11, 4, 18, 42, 5);

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`scheduler-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}

async function chooseFolder(database: TrainingDb, port: FakePort) {
  // pick() registers the folder in the fake port, like a real SAF grant.
  await port.pick();
  await database.meta.bulkPut([
    { key: 'backupFolderUri', value: FOLDER },
    { key: 'backupFolderName', value: 'Training' },
  ]);
}

async function metaValue(database: TrainingDb, key: 'backupDirtySince' | 'backupLastError') {
  return (await database.meta.get(key))?.value;
}

/** Wraps port.write so each write waits for an explicit release; counts started writes. */
function gateWrites(port: FakePort) {
  const write = port.write;
  const pending: (() => void)[] = [];
  let started = 0;
  port.write = async (...args) => {
    started += 1;
    await new Promise<void>((resolve) => pending.push(resolve));
    return write(...args);
  };
  return {
    started: () => started,
    releaseNext: () => pending.shift()?.(),
  };
}

function setup(): { database: TrainingDb; port: FakePort; scheduler: BackupScheduler } {
  const database = freshDb();
  const port = createFakePort();
  const scheduler = createBackupScheduler({
    database,
    port,
    now: () => NOW,
    setTimer: (callback, ms) => setTimeout(callback, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  });
  return { database, port, scheduler };
}

beforeEach(() => {
  // Only the timers the scheduler uses are faked; IndexedDB keeps its own task queue.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

describe('backup scheduler: debounce and single flight', () => {
  it('sets the dirty flag at once and writes exactly once after 3000 ms', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.request('import');

    expect(await metaValue(database, 'backupDirtySince')).toBe(NOW.getTime());
    await vi.advanceTimersByTimeAsync(2999);
    expect(write).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    await vi.waitFor(async () =>
      expect(await metaValue(database, 'backupDirtySince')).toBeUndefined(),
    );
    expect(port.names(FOLDER)).toEqual(['training-backup-2026-12-04.json']);
  });

  it('collapses three requests within 3 s into one write', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(1000);
    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(1000);
    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(2999);
    expect(write).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('runs exactly one more write for a request that arrives while a write is in flight', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const gate = gateWrites(port);

    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(3000);
    await vi.waitFor(() => expect(gate.started()).toBe(1));

    // A second change during the write, and its debounce elapsing before the write ends.
    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(3000);
    expect(gate.started()).toBe(1);

    gate.releaseNext();
    await vi.waitFor(() => expect(gate.started()).toBe(2));
    // The first write finished after the second request: the flag stays for the follow-up.
    expect(await metaValue(database, 'backupDirtySince')).toBeDefined();

    gate.releaseNext();
    await vi.waitFor(async () =>
      expect(await metaValue(database, 'backupDirtySince')).toBeUndefined(),
    );
    await vi.advanceTimersByTimeAsync(10_000);
    expect(gate.started()).toBe(2);
  });

  it('writes nothing and records nothing when no folder is stored (D-02)', async () => {
    const { database, port, scheduler } = setup();
    const write = vi.spyOn(port, 'write');

    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(10_000);

    expect(write).not.toHaveBeenCalled();
    expect(await metaValue(database, 'backupDirtySince')).toBeUndefined();
    expect(await database.meta.get('lastBackupAt')).toBeUndefined();
  });
});

describe('backup scheduler: failures, flushNow, reconcile, folder-chosen', () => {
  it('keeps the dirty flag and records the error on a write failure, and the next request retries', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    port.failNextWrite();

    await expect(scheduler.request('import')).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(3000);

    await vi.waitFor(async () =>
      expect(await metaValue(database, 'backupLastError')).toBe('write_failed'),
    );
    expect(await metaValue(database, 'backupDirtySince')).toBe(NOW.getTime());
    expect(await database.meta.get('lastBackupAt')).toBeUndefined();
    expect(port.names(FOLDER)).toEqual([]);

    await scheduler.request('import');
    await vi.advanceTimersByTimeAsync(3000);

    await vi.waitFor(async () =>
      expect(await metaValue(database, 'backupDirtySince')).toBeUndefined(),
    );
    expect(await metaValue(database, 'backupLastError')).toBeUndefined();
    expect((await database.meta.get('lastBackupAt'))?.value).toBe(NOW.getTime());
    expect(port.names(FOLDER)).toEqual(['training-backup-2026-12-04.json']);
  });

  it('flushNow writes at once while dirty, ignoring the debounce', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.request('import');
    await scheduler.flushNow();

    expect(write).toHaveBeenCalledTimes(1);
    expect(await metaValue(database, 'backupDirtySince')).toBeUndefined();
    // The cancelled debounce does not write a second time.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('flushNow writes nothing when nothing is dirty', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.flushNow();

    expect(write).not.toHaveBeenCalled();
    expect(await database.meta.get('lastBackupAt')).toBeUndefined();
  });

  it('reconcile turns the backup off when the folder is unavailable, and writes nothing', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    await database.meta.put({ key: 'backupDirtySince', value: 1 });
    port.dropPermission();
    const write = vi.spyOn(port, 'write');

    await scheduler.reconcile();

    expect(await database.meta.get('backupFolderUri')).toBeUndefined();
    expect(await database.meta.get('backupFolderName')).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
  });

  it('reconcile flushes once a dirty flag left by a killed process', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    await database.meta.put({ key: 'backupDirtySince', value: 1 });
    const write = vi.spyOn(port, 'write');

    await scheduler.reconcile();

    expect(write).toHaveBeenCalledTimes(1);
    expect(await metaValue(database, 'backupDirtySince')).toBeUndefined();
    expect((await database.meta.get('backupFolderUri'))?.value).toBe(FOLDER);
  });

  it('reconcile writes nothing when the folder is fine and nothing is dirty', async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.reconcile();

    expect(write).not.toHaveBeenCalled();
    expect((await database.meta.get('backupFolderUri'))?.value).toBe(FOLDER);
  });

  it('reconcile does nothing without a stored folder', async () => {
    const { database, port, scheduler } = setup();
    const status = vi.spyOn(port, 'status');

    await scheduler.reconcile();

    expect(status).not.toHaveBeenCalled();
    expect(await database.meta.count()).toBe(0);
  });

  it("request('folder-chosen') writes at once, without waiting for the debounce", async () => {
    const { database, port, scheduler } = setup();
    await chooseFolder(database, port);
    const write = vi.spyOn(port, 'write');

    await scheduler.request('folder-chosen');

    expect(write).toHaveBeenCalledTimes(1);
    expect(port.names(FOLDER)).toEqual(['training-backup-2026-12-04.json']);
    expect(await metaValue(database, 'backupDirtySince')).toBeUndefined();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(write).toHaveBeenCalledTimes(1);
  });
});

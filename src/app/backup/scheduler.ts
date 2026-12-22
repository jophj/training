import { db, type TrainingDb } from '../../db/schema';
import { type BackupFolderPort, backupFolder } from '../../platform/backupFolder';
import { flushBackup } from './flush';

/**
 * Why a rolling backup was requested (D-03). 'folder-chosen' and 'import' come from Settings;
 * 'session-finished' from finishing a session; 'history-edit' from editing or deleting finished
 * history; 'settings-change' from a stored setting (bodyweight included); 'workout-change' from
 * creating, editing, deleting or saving a workout; 'exercise-change' from editing a custom
 * exercise. Only 'folder-chosen' writes at once.
 */
export type BackupReason =
  | 'folder-chosen'
  | 'import'
  | 'session-finished'
  | 'history-edit'
  | 'settings-change'
  | 'workout-change'
  | 'exercise-change';

/** Default quiet period between the last data change and the write (D-03). */
export const BACKUP_DEBOUNCE_MS = 3000;

export interface BackupSchedulerDeps {
  database: TrainingDb;
  port: BackupFolderPort;
  now?: () => Date;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  debounceMs?: number;
}

export interface BackupScheduler {
  /** Marks the data dirty and schedules a write; 'folder-chosen' writes at once. Never throws. */
  request(reason: BackupReason): Promise<void>;
  /** Writes immediately when the data is dirty, ignoring the debounce. Never throws. */
  flushNow(): Promise<void>;
  /** Start-up and Settings-open check: a lost folder turns the backup off, a dirty flag is flushed. */
  reconcile(): Promise<void>;
}

/** The neutral error class stored in meta.backupLastError (no payload, no path). */
const WRITE_FAILED = 'write_failed';

/**
 * Debounced, single-flight rolling backup (D-03). The dirty flag lives in meta.backupDirtySince,
 * so a request that the process did not live to flush is recovered by reconcile() at the next
 * start (T-01-29). With no folder chosen nothing is written and nothing is recorded (D-02).
 */
export function createBackupScheduler({
  database,
  port,
  now = () => new Date(),
  setTimer = (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimer = (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  debounceMs = BACKUP_DEBOUNCE_MS,
}: BackupSchedulerDeps): BackupScheduler {
  let timer: unknown = null;
  let flushing: Promise<void> | null = null;
  let followUp = false;
  // Bumped by every accepted request: a flush only clears the dirty flag when no request arrived
  // while it was writing.
  let generation = 0;

  async function folderUri(): Promise<string | null> {
    const value = (await database.meta.get('backupFolderUri'))?.value;
    return typeof value === 'string' && value !== '' ? value : null;
  }

  async function isDirty(): Promise<boolean> {
    return (await database.meta.get('backupDirtySince')) !== undefined;
  }

  function cancelTimer() {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  }

  async function writeOnce(): Promise<void> {
    const startedAt = generation;
    let result: Awaited<ReturnType<typeof flushBackup>>;
    try {
      result = await flushBackup(database, port, now());
    } catch {
      // Keep the dirty flag so the next request or start retries; record only the error class.
      console.warn('The rolling backup could not be written.');
      await database.meta.put({ key: 'backupLastError', value: WRITE_FAILED }).catch(() => {});
      return;
    }
    // Null: no folder is stored, so there was nothing to do. Not a success, not a failure.
    if (result === null) return;
    // flushBackup already set lastBackupAt and cleared backupLastError.
    await database
      .transaction('rw', database.meta, async () => {
        if (generation === startedAt) await database.meta.delete('backupDirtySince');
      })
      .catch(() => {});
  }

  function flush(): Promise<void> {
    if (flushing) {
      followUp = true;
      return flushing;
    }
    flushing = (async () => {
      try {
        do {
          followUp = false;
          await writeOnce();
        } while (followUp);
      } finally {
        flushing = null;
      }
    })();
    return flushing;
  }

  async function request(reason: BackupReason): Promise<void> {
    try {
      if ((await folderUri()) === null) return;
      generation += 1;
      const at = now().getTime();
      await database.transaction('rw', database.meta, async () => {
        if ((await database.meta.get('backupDirtySince')) === undefined) {
          await database.meta.put({ key: 'backupDirtySince', value: at });
        }
      });
      cancelTimer();
      if (reason === 'folder-chosen') {
        await flush();
        return;
      }
      timer = setTimer(() => {
        timer = null;
        void flush();
      }, debounceMs);
    } catch {
      console.warn('The rolling backup could not be scheduled.');
    }
  }

  async function flushNow(): Promise<void> {
    try {
      cancelTimer();
      if (!(await isDirty())) return;
      await flush();
    } catch {
      console.warn('The rolling backup could not be written.');
    }
  }

  async function reconcile(): Promise<void> {
    try {
      const uri = await folderUri();
      if (uri === null) return;
      let status: 'ok' | 'unavailable';
      try {
        status = await port.status(uri);
      } catch {
        // The check itself failed: keep the setting, the next write decides.
        return;
      }
      if (status === 'unavailable') {
        cancelTimer();
        await database.meta.bulkDelete(['backupFolderUri', 'backupFolderName']);
        return;
      }
      if (await isDirty()) {
        cancelTimer();
        await flush();
      }
    } catch {
      console.warn('The backup folder could not be checked.');
    }
  }

  return { request, flushNow, reconcile };
}

const appScheduler = createBackupScheduler({ database: db, port: backupFolder });

/** Requests a rolling backup on the app database. A no-op where the folder does not exist (web). */
export function requestBackup(reason: BackupReason): Promise<void> {
  if (!backupFolder.isSupported()) return Promise.resolve();
  return appScheduler.request(reason);
}

/** Flushes a pending backup immediately (the app is going to the background). */
export function flushBackupNow(): Promise<void> {
  if (!backupFolder.isSupported()) return Promise.resolve();
  return appScheduler.flushNow();
}

/** Start-up and Settings-open check of the stored folder (D-02, D-03). */
export function reconcileBackup(): Promise<void> {
  if (!backupFolder.isSupported()) return Promise.resolve();
  return appScheduler.reconcile();
}

import { requestPersistence } from '../platform/storage';
import { db, type TrainingDb } from './schema';

// Handlers are registered once per database object; the latest onBlocked callback is kept here so a
// Retry (which calls bootDatabase again) does not stack duplicate listeners.
const blockedCallbacks = new WeakMap<TrainingDb, (() => void) | undefined>();
const registered = new WeakSet<TrainingDb>();

function registerHandlers(database: TrainingDb, onBlocked: (() => void) | undefined): void {
  blockedCallbacks.set(database, onBlocked);
  if (registered.has(database)) {
    return;
  }
  registered.add(database);
  // A newer tab or build wants to upgrade the schema: release the connection so it can proceed,
  // then reload to pick up the matching code. Returning false skips Dexie's default handler.
  database.on('versionchange', () => {
    database.close();
    location.reload();
    return false;
  });
  // Another connection holds the database open. The pending open keeps waiting and resolves once
  // that connection closes; the callback only lets the UI explain the wait.
  database.on('blocked', () => {
    blockedCallbacks.get(database)?.();
  });
}

/**
 * Writes meta.firstLaunchAt only when the row is absent, inside one read-write transaction, and
 * returns the stored value.
 */
export async function ensureFirstLaunch(database: TrainingDb, now: number): Promise<number> {
  return database.transaction('rw', database.meta, async () => {
    const existing = await database.meta.get('firstLaunchAt');
    if (existing && typeof existing.value === 'number') {
      return existing.value;
    }
    await database.meta.put({ key: 'firstLaunchAt', value: now });
    return now;
  });
}

/**
 * Opens the database, records the first launch once and asks for persistent storage.
 * A rejected open propagates to the caller. Boot never deletes the database, clears a table or
 * resets anything: recovery from any failure is only ever a new open attempt.
 */
export async function bootDatabase(
  database: TrainingDb = db,
  now: () => number = Date.now,
  onBlocked?: () => void,
): Promise<'ready'> {
  registerHandlers(database, onBlocked);
  await database.open();
  await ensureFirstLaunch(database, now());
  void requestPersistence();
  return 'ready';
}

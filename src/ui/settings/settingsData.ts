import { liveQuery } from 'dexie';
import { useEffect, useSyncExternalStore } from 'react';
import { loadCustomExercises } from '../../db/exerciseRepo';
import { db } from '../../db/schema';
import {
  loadBodyweightCentikg,
  loadSessionSettings,
  loadStatsSettings,
  type SessionSettings,
  type StatsSettings,
} from '../../db/settingsRepo';
import { type AppInfo, getAppInfo } from '../../platform/appInfo';
import { getStorageStatus, type StorageStatus } from '../../platform/storage';

// Everything the Settings screen shows, held in one live store. IndexedDB can only be read
// asynchronously, so a screen that starts its reads on mount paints defaults first and then changes
// them. App keeps this store subscribed from start-up, so Settings has the stored values on its
// first render.

interface StoredData {
  session: SessionSettings;
  stats: StatsSettings;
  bodyweightCentikg: number | null;
  sessions: number;
  sets: number;
  customExercises: number;
  firstLaunchAt: number | null;
}

interface PlatformData {
  /** null when the platform could not say. */
  appInfo: AppInfo | null;
  storage: StorageStatus;
}

export type SettingsData = StoredData & PlatformData;

let stored: StoredData | undefined;
let platform: PlatformData | undefined;
let snapshot: SettingsData | undefined;
let failure: { error: unknown } | undefined;
let stop: (() => void) | undefined;
/** Changes on every start and stop, so an answer from an earlier run is dropped. */
let run = 0;
const listeners = new Set<() => void>();

function publish() {
  snapshot = stored && platform ? { ...stored, ...platform } : undefined;
  for (const listener of listeners) listener();
}

async function loadStored(): Promise<StoredData> {
  const [session, stats, bodyweightCentikg, sessions, sets, customExercises, firstLaunch] =
    await Promise.all([
      loadSessionSettings(db),
      loadStatsSettings(db),
      loadBodyweightCentikg(db),
      db.sessions.count(),
      db.sets.count(),
      // The same read as the list behind the link, so the count and the rows cannot disagree.
      loadCustomExercises(db),
      db.meta.get('firstLaunchAt'),
    ]);
  return {
    session,
    stats,
    bodyweightCentikg,
    sessions,
    sets,
    customExercises: customExercises.length,
    firstLaunchAt: typeof firstLaunch?.value === 'number' ? firstLaunch.value : null,
  };
}

/** Storage usage and permission are not observable, so this reads them again. */
async function refreshPlatform() {
  if (stop === undefined) return;
  const current = run;
  const [appInfo, storage] = await Promise.all([
    getAppInfo().catch(() => null),
    getStorageStatus(),
  ]);
  if (current !== run) return;
  platform = { appInfo, storage };
  publish();
}

function start() {
  run += 1;
  const subscription = liveQuery(loadStored).subscribe({
    next: (value) => {
      stored = value;
      failure = undefined;
      publish();
      // The data changed, so the storage usage may have too.
      void refreshPlatform();
    },
    error: (error: unknown) => {
      failure = { error };
      publish();
    },
  });
  stop = () => subscription.unsubscribe();
}

/** Keeps the store live until the returned function is called. */
export function subscribeSettingsData(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    run += 1;
    stop?.();
    stop = undefined;
    stored = undefined;
    platform = undefined;
    snapshot = undefined;
    failure = undefined;
  };
}

/** The latest values, or undefined until the first read has answered. */
export function getSettingsData(): SettingsData | undefined {
  return snapshot;
}

/** Mounted once in App: keeps the values ready without re-rendering anything. */
export function SettingsDataKeeper() {
  useEffect(() => subscribeSettingsData(() => {}), []);
  return null;
}

/** The live Settings values: undefined only when nothing has been read yet (a cold open). */
export function useSettingsData(): SettingsData | undefined {
  const data = useSyncExternalStore(subscribeSettingsData, getSettingsData);
  const failed = useSyncExternalStore(subscribeSettingsData, () => failure);
  // Measured again on the way out, for the next visit: doing it on the way in would change the
  // usage figure just after the screen has appeared.
  useEffect(() => () => void refreshPlatform(), []);
  if (data === undefined && failed) throw failed.error;
  return data;
}

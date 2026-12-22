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
import type { Query } from '../data/liveData';

/** Everything the Settings screen shows. */
export interface SettingsData {
  session: SessionSettings;
  stats: StatsSettings;
  bodyweightCentikg: number | null;
  sessions: number;
  sets: number;
  customExercises: number;
  firstLaunchAt: number | null;
  /** null when the platform could not say. */
  appInfo: AppInfo | null;
  /** Measured with each read; the browser does not announce changes to it. */
  storage: StorageStatus;
}

async function loadSettingsData(): Promise<SettingsData> {
  const [
    session,
    stats,
    bodyweightCentikg,
    sessions,
    sets,
    customExercises,
    firstLaunch,
    appInfo,
    storage,
  ] = await Promise.all([
    loadSessionSettings(db),
    loadStatsSettings(db),
    loadBodyweightCentikg(db),
    db.sessions.count(),
    db.sets.count(),
    // The same read as the list behind the link, so the count and the rows cannot disagree.
    loadCustomExercises(db),
    db.meta.get('firstLaunchAt'),
    getAppInfo().catch(() => null),
    getStorageStatus(),
  ]);
  return {
    session,
    stats,
    bodyweightCentikg,
    sessions,
    sets,
    customExercises: customExercises.length,
    firstLaunchAt: typeof firstLaunch?.value === 'number' ? firstLaunch.value : null,
    appInfo,
    storage,
  };
}

export const settingsQuery: Query<SettingsData> = { key: 'settings', read: loadSettingsData };

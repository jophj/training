import Dexie, { type EntityTable } from 'dexie';
import { sessionDurationSeconds } from '../domain/session/sessionClock';
import { BODYWEIGHT_SETTING_KEY } from './settingsRepo';

// One-way: the database name is the on-device identity of the data. Changing it orphans every
// stored row the same way changing the Capacitor appId or origin does (D-13, guarded by a test).
export const DB_NAME = 'training';

// Sample-data builds never open the live database: each PR preview and each demo release has its own.
const DEMO_DB_NAME = __PR_NUMBER__
  ? `training-pr-${__PR_NUMBER__}`
  : `training-demo-${__APP_VERSION__}`;

export type LoadType = 'external' | 'bodyweight' | 'assisted';
export type SetKind = 'normal' | 'warmup' | 'drop';

export interface Exercise {
  id: string;
  name: string;
  nameKey: string;
  equipment: string | null;
  primaryMuscle: string;
  loadType: LoadType;
  source: 'bundled' | 'custom';
  sourceId: string | null;
  datasetVersion: number | null;
  archivedAt: number | null;
}

export interface TemplateSlot {
  slotId: string;
  exerciseId: string;
}

export interface Template {
  id: string;
  name: string;
  label: string;
  labelKey: string;
  slots: TemplateSlot[];
  createdAt: number;
  updatedAt: number;
}

export interface Session {
  id: string;
  label: string;
  labelKey: string;
  status: 'active' | 'finished';
  startedAt: number;
  endedAt: number | null;
  /**
   * Whole seconds from startedAt to endedAt (the last logged set). Written when the session is
   * finished and kept in step with endedAt by History edits; null while the session is active.
   */
  durationSeconds: number | null;
  /** YYYY-MM-DD in the device's local time, frozen when the session starts. */
  localDate: string;
  /** IANA time zone name, frozen when the session starts. */
  timezone: string;
  sourceTemplateId: string | null;
  baseSlots: TemplateSlot[] | null;
  baseTemplateUpdatedAt: number | null;
}

export interface SessionExercise {
  id: string;
  sessionId: string;
  exerciseId: string;
  order: number;
  slotId: string | null;
  swappedFromExerciseId: string | null;
}

export interface SetEntry {
  id: string;
  sessionId: string;
  sessionExerciseId: string;
  exerciseId: string;
  index: number;
  /** Centi-kg: 2.5 kg is stored as 250. */
  weightCentikg: number;
  reps: number;
  /** Half-steps of reps in reserve, 0..10 (RIR 0 to 5). */
  rirHalves: number;
  kind: SetKind;
  loggedAt: number;
}

/**
 * The in-memory bodyweight entry the stats read, built from the `bodyweightCentikg` setting by
 * `bodyweightEntries`. Not stored: since schema v3 there is no bodyweights table.
 */
export interface Bodyweight {
  id: string;
  measuredAt: number;
  weightCentikg: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

export type MetaKey =
  | 'firstLaunchAt'
  | 'backupFolderUri'
  | 'backupFolderName'
  | 'lastBackupAt'
  | 'backupDirtySince'
  | 'backupLastError'
  | 'lastSnapshotAt'
  | 'lastSnapshotRef'
  | 'bundledDatasetVersion'
  | 'restTimer'
  | 'restPermissionOfferDone'
  | 'restExactOfferDone'
  // Sample-data builds only: which sessions are samples, and when their dates were last current.
  | 'sampleData';

/** Device-local rows: never exported, never cleared by an import. */
export interface MetaRow {
  key: MetaKey;
  value: unknown;
}

export type TrainingDb = Dexie & {
  exercises: EntityTable<Exercise, 'id'>;
  templates: EntityTable<Template, 'id'>;
  sessions: EntityTable<Session, 'id'>;
  sessionExercises: EntityTable<SessionExercise, 'id'>;
  sets: EntityTable<SetEntry, 'id'>;
  settings: EntityTable<SettingRow, 'key'>;
  meta: EntityTable<MetaRow, 'key'>;
};

/** The six non-meta tables, in export order. */
export const DATA_TABLE_NAMES = [
  'exercises',
  'templates',
  'sessions',
  'sessionExercises',
  'sets',
  'settings',
] as const;

export function createDb(name: string = DB_NAME): TrainingDb {
  // 'strict' makes Chrome flush each write transaction to disk before it reports success, so a
  // logged set survives an app kill or a phone restart (SESS-10). One write per set, so the cost
  // is negligible. It is a constructor option, not a schema change.
  const database = new Dexie(name, { chromeTransactionDurability: 'strict' }) as TrainingDb;
  // db.version(1) is the shipped block: never edit it. Version 2 adds Session.durationSeconds and
  // backfills it. Version 3 moves the newest bodyweight entry into the `bodyweightCentikg` setting
  // and drops the bodyweights store; a later schema change adds db.version(4) with an upgrade.
  // archivedAt is deliberately unindexed: IndexedDB cannot index null, so the roughly one thousand
  // exercises are filtered in memory.
  database.version(1).stores({
    exercises: 'id, nameKey, primaryMuscle, source',
    templates: 'id, updatedAt',
    sessions: 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId',
    sessionExercises: 'id, sessionId, exerciseId',
    sets: 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]',
    bodyweights: 'id, measuredAt',
    settings: 'key',
    meta: 'key',
  });
  // Data-only upgrade: no stores change, so Dexie carries every table and index forward. The callback
  // returns the Dexie collection promise and awaits nothing else (a non-Dexie await would commit the
  // upgrade transaction early).
  database.version(2).upgrade((tx) =>
    tx
      .table('sessions')
      .toCollection()
      .modify((session: Record<string, unknown>) => {
        const { status, startedAt, endedAt } = session;
        session.durationSeconds =
          status === 'finished' && typeof startedAt === 'number' && typeof endedAt === 'number'
            ? sessionDurationSeconds(startedAt, endedAt)
            : null;
      }),
  );
  // The bodyweights store is dropped. Dexie runs this callback first and deletes the removed store
  // afterwards, so the table is still readable here. The newest entry becomes the setting, unless a
  // setting row already exists. Only Dexie promises are chained (see version 2).
  database
    .version(3)
    .stores({ bodyweights: null })
    .upgrade((tx) =>
      tx
        .table('bodyweights')
        .orderBy('measuredAt')
        .last()
        .then((latest: { weightCentikg: number } | undefined) => {
          if (latest === undefined) return undefined;
          return tx
            .table('settings')
            .get(BODYWEIGHT_SETTING_KEY)
            .then((existing: unknown) =>
              existing === undefined
                ? tx
                    .table('settings')
                    .put({ key: BODYWEIGHT_SETTING_KEY, value: latest.weightCentikg })
                : undefined,
            );
        }),
    );
  return database;
}

export const db: TrainingDb = createDb(__DEMO__ ? DEMO_DB_NAME : DB_NAME);

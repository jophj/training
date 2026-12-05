import type {
  Bodyweight,
  Exercise,
  Session,
  SessionExercise,
  SetEntry,
  SettingRow,
  Template,
} from '../../db/schema';
import { type Backup, type BackupSessionRow, CURRENT_FORMAT_VERSION } from './format';

/** Rows of the seven data tables (settings as key/value rows). The meta table is never included. */
export interface AllData {
  exercises: Exercise[];
  templates: Template[];
  sessions: Session[];
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
  bodyweights: Bodyweight[];
  settings: SettingRow[];
}

export interface BackupInfo {
  exportedAt: number;
  appVersion: string;
  timezone: string;
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

function byId<T extends { id: string }>(a: T, b: T): number {
  return compareText(a.id, b.id);
}

// Every row is rebuilt field by field in a fixed key order, so the JSON text depends only on the
// stored values and never on the key order a row happened to be written with.

function exerciseRow(row: Exercise): Exercise {
  return {
    id: row.id,
    name: row.name,
    nameKey: row.nameKey,
    equipment: row.equipment,
    primaryMuscle: row.primaryMuscle,
    loadType: row.loadType,
    source: row.source,
    sourceId: row.sourceId,
    datasetVersion: row.datasetVersion,
    archivedAt: row.archivedAt,
  };
}

function templateRow(row: Template): Template {
  return {
    id: row.id,
    name: row.name,
    label: row.label,
    labelKey: row.labelKey,
    slots: row.slots.map((slot) => ({ slotId: slot.slotId, exerciseId: slot.exerciseId })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function sessionExerciseRow(row: SessionExercise): SessionExercise {
  return {
    id: row.id,
    sessionId: row.sessionId,
    exerciseId: row.exerciseId,
    order: row.order,
    slotId: row.slotId,
    swappedFromExerciseId: row.swappedFromExerciseId,
  };
}

function setRow(row: SetEntry): SetEntry {
  return {
    id: row.id,
    sessionId: row.sessionId,
    sessionExerciseId: row.sessionExerciseId,
    exerciseId: row.exerciseId,
    index: row.index,
    weightCentikg: row.weightCentikg,
    reps: row.reps,
    rirHalves: row.rirHalves,
    kind: row.kind,
    loggedAt: row.loggedAt,
  };
}

function sessionRow(
  row: Session,
  sessionExercises: SessionExercise[],
  sets: SetEntry[],
): BackupSessionRow {
  return {
    id: row.id,
    label: row.label,
    labelKey: row.labelKey,
    status: row.status,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    durationSeconds: row.durationSeconds,
    localDate: row.localDate,
    timezone: row.timezone,
    sourceTemplateId: row.sourceTemplateId,
    baseSlots: row.baseSlots
      ? row.baseSlots.map((slot) => ({ slotId: slot.slotId, exerciseId: slot.exerciseId }))
      : null,
    baseTemplateUpdatedAt: row.baseTemplateUpdatedAt,
    sessionExercises: sessionExercises
      .map(sessionExerciseRow)
      .sort((a, b) => a.order - b.order || compareText(a.id, b.id)),
    sets: sets.map(setRow).sort((a, b) => a.index - b.index || compareText(a.id, b.id)),
  };
}

function groupBySession<T extends { sessionId: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(row.sessionId);
    if (group) {
      group.push(row);
    } else {
      groups.set(row.sessionId, [row]);
    }
  }
  return groups;
}

/**
 * Builds the export document with a deterministic order: exercises, templates and bodyweights by
 * id; sessions by startedAt then id; nested session exercises by order then id; nested sets by
 * index then id; settings keys sorted. Rows that name a session missing from `data.sessions`
 * have nowhere to nest in the format and are left out; the app never writes such rows.
 */
export function buildBackup(data: AllData, info: BackupInfo): Backup {
  const exercisesBySession = groupBySession(data.sessionExercises);
  const setsBySession = groupBySession(data.sets);

  const settings: Record<string, Backup['settings'][string]> = {};
  for (const row of [...data.settings].sort((a, b) => compareText(a.key, b.key))) {
    settings[row.key] = (row.value ?? null) as Backup['settings'][string];
  }

  return {
    app: 'training',
    formatVersion: CURRENT_FORMAT_VERSION,
    exportedAt: info.exportedAt,
    appVersion: info.appVersion,
    datasetVersion: null,
    timezone: info.timezone,
    settings,
    exercises: data.exercises.map(exerciseRow).sort(byId),
    templates: data.templates.map(templateRow).sort(byId),
    sessions: [...data.sessions]
      .sort((a, b) => a.startedAt - b.startedAt || compareText(a.id, b.id))
      .map((session) =>
        sessionRow(
          session,
          exercisesBySession.get(session.id) ?? [],
          setsBySession.get(session.id) ?? [],
        ),
      ),
    bodyweights: [...data.bodyweights].sort(byId),
  };
}

/** The export text: two-space JSON plus a trailing newline. */
export function toBackupJson(backup: Backup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

/** The seven table row arrays of a validated backup, for the import replace. */
export function flattenBackup(backup: Backup): AllData {
  const sessionExercises: SessionExercise[] = [];
  const sets: SetEntry[] = [];
  const sessions: Session[] = backup.sessions.map((row) => {
    sessionExercises.push(...row.sessionExercises);
    sets.push(...row.sets);
    const { sessionExercises: _sessionExercises, sets: _sets, ...session } = row;
    return session;
  });
  return {
    exercises: backup.exercises,
    templates: backup.templates,
    sessions,
    sessionExercises,
    sets,
    bodyweights: backup.bodyweights,
    settings: Object.entries(backup.settings).map(([key, value]) => ({ key, value })),
  };
}

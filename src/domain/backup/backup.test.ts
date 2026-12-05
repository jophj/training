import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { exportData } from '../../app/commands/exportData';
import { bootDatabase } from '../../db/boot';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
  type TrainingDb,
} from '../../db/schema';
import { BackupSchema } from './format';
import { migrateToCurrent } from './migrations';
import { type AllData, buildBackup, flattenBackup, toBackupJson } from './serialize';

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`backup-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}

afterEach(async () => {
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

const FIXED_NOW = new Date(2026, 11, 4, 18, 42, 5).getTime();

describe('export of a populated database', () => {
  it('parses with BackupSchema, holds the stored rows and holds no meta row', async () => {
    const database = freshDb();
    await bootDatabase(database, () => FIXED_NOW);
    await database.exercises.add({
      id: 'ex-custom-1',
      name: 'Cable Row',
      nameKey: 'cable row',
      equipment: 'cable',
      primaryMuscle: 'back',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await database.sessions.add({
      id: 'se-1',
      label: 'Pull',
      labelKey: 'pull',
      status: 'finished',
      startedAt: FIXED_NOW - 3_600_000,
      endedAt: FIXED_NOW - 600_000,
      localDate: '2026-12-04',
      timezone: 'UTC',
      sourceTemplateId: null,
      baseSlots: null,
      baseTemplateUpdatedAt: null,
      durationSeconds: 3000,
    });
    await database.sessionExercises.add({
      id: 'sx-1',
      sessionId: 'se-1',
      exerciseId: 'ex-custom-1',
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    });
    await database.sets.add({
      id: 'set-1',
      sessionId: 'se-1',
      sessionExerciseId: 'sx-1',
      exerciseId: 'ex-custom-1',
      index: 0,
      weightCentikg: 6250,
      reps: 8,
      rirHalves: 3,
      kind: 'normal',
      loggedAt: FIXED_NOW - 1_800_000,
    });
    await database.settings.add({ key: 'restSeconds', value: 120 });

    const { fileName, json } = await exportData(database, () => FIXED_NOW);

    expect(fileName).toBe('training-export-2026-12-04-1842.json');
    expect(json.endsWith('}\n')).toBe(true);

    const parsed = BackupSchema.parse(JSON.parse(json));
    expect(parsed.app).toBe('training');
    expect(parsed.formatVersion).toBe(2);
    expect(parsed.sessions[0]?.durationSeconds).toBe(3000);
    expect(parsed.exportedAt).toBe(FIXED_NOW);
    expect(parsed.settings).toEqual({ restSeconds: 120 });
    expect(parsed.exercises.map((row) => row.id)).toEqual(['ex-custom-1']);
    expect(parsed.sessions).toHaveLength(1);
    expect(parsed.sessions[0]?.sessionExercises.map((row) => row.id)).toEqual(['sx-1']);
    expect(parsed.sessions[0]?.sets.map((row) => row.id)).toEqual(['set-1']);

    // The boot wrote meta.firstLaunchAt; nothing device-local may reach the file.
    expect(await database.meta.count()).toBeGreaterThan(0);
    expect(json).not.toContain('firstLaunchAt');
    expect(json).not.toContain('"meta"');
  });
});

// ---------------------------------------------------------------------------------------------
// Determinism, empty export and schema integrity (DATA-02 edges)
// ---------------------------------------------------------------------------------------------

const EMPTY_INFO = { exportedAt: 0, appVersion: '0.1.0', timezone: 'UTC' };

function emptyData(): AllData {
  return {
    exercises: [],
    templates: [],
    sessions: [],
    sessionExercises: [],
    sets: [],
    bodyweights: [],
    settings: [],
  };
}

function customExercise(id: string): Exercise {
  return {
    id,
    name: id,
    nameKey: id,
    equipment: null,
    primaryMuscle: 'back',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function session(id: string, startedAt: number): Session {
  return {
    id,
    label: 'Pull',
    labelKey: 'pull',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1000,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function sessionExercise(
  id: string,
  sessionId: string,
  exerciseId: string,
  order: number,
): SessionExercise {
  return { id, sessionId, exerciseId, order, slotId: null, swappedFromExerciseId: null };
}

function setEntry(
  id: string,
  sessionId: string,
  sessionExerciseId: string,
  exerciseId: string,
  index: number,
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId,
    exerciseId,
    index,
    weightCentikg: 10000,
    reps: 5,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: 1_000 + index,
  };
}

async function seed(database: TrainingDb, data: AllData): Promise<void> {
  await database.exercises.bulkAdd(data.exercises);
  await database.templates.bulkAdd(data.templates);
  await database.sessions.bulkAdd(data.sessions);
  await database.sessionExercises.bulkAdd(data.sessionExercises);
  await database.sets.bulkAdd(data.sets);
  await database.bodyweights.bulkAdd(data.bodyweights);
  await database.settings.bulkAdd(data.settings);
}

function orderedData(): AllData {
  return {
    exercises: [customExercise('ex-a'), customExercise('ex-b'), customExercise('ex-c')],
    templates: [
      {
        id: 'tpl-1',
        name: 'Pull',
        label: 'Pull',
        labelKey: 'pull',
        slots: [{ slotId: 'sl-1', exerciseId: 'ex-a' }],
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'tpl-2',
        name: 'Push',
        label: 'Push',
        labelKey: 'push',
        slots: [{ slotId: 'sl-2', exerciseId: 'bundled:bench-press' }],
        createdAt: 3,
        updatedAt: 4,
      },
    ],
    sessions: [session('s-b', 500), session('s-a', 500), session('s-0', 100)],
    sessionExercises: [
      sessionExercise('sx-2', 's-a', 'ex-b', 1),
      sessionExercise('sx-1', 's-a', 'ex-a', 1),
      sessionExercise('sx-0', 's-a', 'ex-c', 0),
      sessionExercise('sx-3', 's-b', 'ex-a', 0),
    ],
    sets: [
      setEntry('set-3', 's-a', 'sx-1', 'ex-a', 1),
      setEntry('set-2', 's-a', 'sx-1', 'ex-a', 1),
      setEntry('set-1', 's-a', 'sx-1', 'ex-a', 0),
      setEntry('set-4', 's-b', 'sx-3', 'ex-a', 0),
    ],
    bodyweights: [
      { id: 'bw-2', measuredAt: 20, weightCentikg: 8050 },
      { id: 'bw-1', measuredAt: 30, weightCentikg: 8000 },
    ],
    settings: [
      { key: 'zeta', value: 1 },
      { key: 'alpha', value: { nested: true } },
    ],
  };
}

function reversed(data: AllData): AllData {
  return {
    exercises: [...data.exercises].reverse(),
    templates: [...data.templates].reverse(),
    sessions: [...data.sessions].reverse(),
    sessionExercises: [...data.sessionExercises].reverse(),
    sets: [...data.sets].reverse(),
    bodyweights: [...data.bodyweights].reverse(),
    settings: [...data.settings].reverse(),
  };
}

describe('export of an empty database', () => {
  it('parses, holds empty arrays and settings {}, and equals the v1 fixture migrated to the current format', async () => {
    const database = freshDb();
    await bootDatabase(database, () => FIXED_NOW);

    const { json } = await exportData(database, () => 0);
    const parsed = BackupSchema.parse(JSON.parse(json));
    expect(parsed.exercises).toEqual([]);
    expect(parsed.templates).toEqual([]);
    expect(parsed.sessions).toEqual([]);
    expect(parsed.bodyweights).toEqual([]);
    expect(parsed.settings).toEqual({});

    const fixtureText = readFileSync(
      new URL('../../../fixtures/export-v1-empty.json', import.meta.url),
      'utf8',
    );
    // With no sessions, the only difference from the version 1 file is formatVersion 2.
    const migrated = migrateToCurrent(JSON.parse(fixtureText));
    const normalised = { ...parsed, ...EMPTY_INFO };
    expect(normalised).toEqual(migrated);
    expect(toBackupJson(buildBackup(emptyData(), EMPTY_INFO))).toBe(
      fixtureText.replace('"formatVersion": 1', '"formatVersion": 2'),
    );
  });
});

describe('export determinism and ordering', () => {
  it('returns identical strings for two exports with the same clock', async () => {
    const database = freshDb();
    await seed(database, orderedData());

    const first = await exportData(database, () => FIXED_NOW);
    const second = await exportData(database, () => FIXED_NOW);
    expect(second.json).toBe(first.json);
  });

  it('writes rows in the documented order regardless of insertion order', async () => {
    const forward = freshDb();
    await seed(forward, orderedData());
    const backward = freshDb();
    await seed(backward, reversed(orderedData()));

    const a = await exportData(forward, () => FIXED_NOW);
    const b = await exportData(backward, () => FIXED_NOW);
    expect(b.json).toBe(a.json);

    const parsed = BackupSchema.parse(JSON.parse(a.json));
    expect(parsed.exercises.map((row) => row.id)).toEqual(['ex-a', 'ex-b', 'ex-c']);
    expect(parsed.templates.map((row) => row.id)).toEqual(['tpl-1', 'tpl-2']);
    expect(parsed.bodyweights.map((row) => row.id)).toEqual(['bw-1', 'bw-2']);
    expect(parsed.sessions.map((row) => row.id)).toEqual(['s-0', 's-a', 's-b']);
    const sessionA = parsed.sessions.find((row) => row.id === 's-a');
    expect(sessionA?.sessionExercises.map((row) => row.id)).toEqual(['sx-0', 'sx-1', 'sx-2']);
    expect(sessionA?.sets.map((row) => row.id)).toEqual(['set-1', 'set-2', 'set-3']);
    expect(Object.keys(parsed.settings)).toEqual(['alpha', 'zeta']);
  });

  it('flattens a backup back to the rows it was built from', () => {
    const data = orderedData();
    const flat = flattenBackup(buildBackup(data, EMPTY_INFO));
    const sortById = <T extends { id: string }>(rows: T[]) =>
      [...rows].sort((x, y) => x.id.localeCompare(y.id));
    expect(sortById(flat.exercises)).toEqual(sortById(data.exercises));
    expect(sortById(flat.sessions)).toEqual(sortById(data.sessions));
    expect(sortById(flat.sessionExercises)).toEqual(sortById(data.sessionExercises));
    expect(sortById(flat.sets)).toEqual(sortById(data.sets));
    expect(sortById(flat.templates)).toEqual(sortById(data.templates));
    expect(sortById(flat.bodyweights)).toEqual(sortById(data.bodyweights));
    expect(flat.settings.map((row) => row.key).sort()).toEqual(['alpha', 'zeta']);
  });
});

describe('unlabeled sessions', () => {
  it("exports a finished session with label '' and flattens it back unchanged", () => {
    const data: AllData = {
      ...emptyData(),
      exercises: [customExercise('ex-a')],
      sessions: [{ ...session('s-blank', 100), label: '', labelKey: '' }],
      sessionExercises: [sessionExercise('sx-a', 's-blank', 'ex-a', 0)],
      sets: [setEntry('set-1', 's-blank', 'sx-a', 'ex-a', 0)],
    };

    const json = JSON.parse(toBackupJson(buildBackup(data, EMPTY_INFO)));
    const parsed = BackupSchema.parse(json);
    const flat = flattenBackup(parsed);

    expect(flat.sessions).toHaveLength(1);
    expect(flat.sessions[0]).toMatchObject({ id: 's-blank', label: '', labelKey: '' });
  });
});

// Each integrity case starts from this valid document and changes exactly one thing.
function validBackup(): Json {
  const data: AllData = {
    exercises: [customExercise('ex-a'), customExercise('ex-b')],
    templates: [
      {
        id: 'tpl-1',
        name: 'Pull',
        label: 'Pull',
        labelKey: 'pull',
        slots: [{ slotId: 'sl-1', exerciseId: 'ex-a' }],
        createdAt: 1,
        updatedAt: 2,
      },
    ],
    sessions: [
      {
        ...session('s-1', 100),
        baseSlots: [{ slotId: 'sl-1', exerciseId: 'ex-a' }],
      },
      session('s-2', 200),
    ],
    sessionExercises: [
      sessionExercise('sx-a', 's-1', 'ex-a', 0),
      sessionExercise('sx-b', 's-1', 'ex-b', 1),
      sessionExercise('sx-c', 's-2', 'ex-a', 0),
    ],
    sets: [
      setEntry('set-1', 's-1', 'sx-a', 'ex-a', 0),
      setEntry('set-2', 's-2', 'sx-c', 'ex-a', 0),
    ],
    bodyweights: [],
    settings: [],
  };
  return JSON.parse(toBackupJson(buildBackup(data, EMPTY_INFO))) as Json;
}

// Test documents are edited by path, so the loose type is intentional.
// biome-ignore lint/suspicious/noExplicitAny: edited by path in tests
type Json = Record<string, any>;

function issuePaths(input: unknown): string[] {
  const result = BackupSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

describe('BackupSchema integrity rules', () => {
  it('accepts the valid base document', () => {
    expect(BackupSchema.safeParse(validBackup()).success).toBe(true);
  });

  it('rejects a duplicate session id and names the repeated row', () => {
    const doc = validBackup();
    doc.sessions[1].id = 's-1';
    expect(issuePaths(doc)).toContain('sessions.1.id');
  });

  it('rejects a nested set whose sessionId differs from its parent', () => {
    const doc = validBackup();
    doc.sessions[0].sets[0].sessionId = 's-2';
    expect(issuePaths(doc)).toContain('sessions.0.sets.0.sessionId');
  });

  it('rejects a nested session exercise whose sessionId differs from its parent', () => {
    const doc = validBackup();
    doc.sessions[0].sessionExercises[0].sessionId = 's-2';
    expect(issuePaths(doc)).toContain('sessions.0.sessionExercises.0.sessionId');
  });

  it('rejects a set whose sessionExerciseId belongs to another session', () => {
    const doc = validBackup();
    doc.sessions[0].sets[0].sessionExerciseId = 'sx-c';
    expect(issuePaths(doc)).toContain('sessions.0.sets.0.sessionExerciseId');
  });

  it('rejects an unknown non-bundled exerciseId on a set and accepts a bundled: one', () => {
    const rejected = validBackup();
    rejected.sessions[0].sessionExercises[0].exerciseId = 'ghost';
    rejected.sessions[0].sets[0].exerciseId = 'ghost';
    expect(issuePaths(rejected)).toContain('sessions.0.sets.0.exerciseId');

    const accepted = validBackup();
    accepted.sessions[0].sessionExercises[0].exerciseId = 'bundled:bench-press';
    accepted.sessions[0].sets[0].exerciseId = 'bundled:bench-press';
    expect(BackupSchema.safeParse(accepted).success).toBe(true);
  });

  it('accepts a set whose exerciseId matches its session exercise and rejects a different valid exercise (L71@d832564)', () => {
    const matching = validBackup();
    expect(matching.sessions[0].sets[0].sessionExerciseId).toBe('sx-a');
    expect(matching.sessions[0].sets[0].exerciseId).toBe('ex-a');
    expect(BackupSchema.safeParse(matching).success).toBe(true);

    // ex-b is a valid custom exercise and sx-b belongs to the same session, but sx-a is ex-a.
    const mismatched = validBackup();
    mismatched.sessions[0].sets[0].exerciseId = 'ex-b';
    expect(issuePaths(mismatched)).toEqual(['sessions.0.sets.0.exerciseId']);
  });

  it('rejects a template slot with an unknown non-bundled exerciseId and accepts custom and bundled: ones', () => {
    const rejected = validBackup();
    rejected.templates[0].slots[0].exerciseId = 'ghost';
    expect(issuePaths(rejected)).toEqual(['templates.0.slots.0.exerciseId']);

    const custom = validBackup();
    custom.templates[0].slots[0].exerciseId = 'ex-b';
    expect(BackupSchema.safeParse(custom).success).toBe(true);

    const bundled = validBackup();
    bundled.templates[0].slots[0].exerciseId = 'bundled:squat';
    expect(BackupSchema.safeParse(bundled).success).toBe(true);
  });

  it('rejects a session baseSlots exerciseId that is unknown and accepts null, custom and bundled: baseSlots', () => {
    const rejected = validBackup();
    rejected.sessions[0].baseSlots[0].exerciseId = 'ghost';
    expect(issuePaths(rejected)).toEqual(['sessions.0.baseSlots.0.exerciseId']);

    const nullSlots = validBackup();
    nullSlots.sessions[0].baseSlots = null;
    expect(BackupSchema.safeParse(nullSlots).success).toBe(true);

    const custom = validBackup();
    custom.sessions[0].baseSlots[0].exerciseId = 'ex-b';
    expect(BackupSchema.safeParse(custom).success).toBe(true);

    const bundled = validBackup();
    bundled.sessions[0].baseSlots[0].exerciseId = 'bundled:squat';
    expect(BackupSchema.safeParse(bundled).success).toBe(true);
  });

  it('rejects an unknown non-bundled swappedFromExerciseId and accepts null and bundled:', () => {
    const rejected = validBackup();
    rejected.sessions[0].sessionExercises[0].swappedFromExerciseId = 'ghost';
    expect(issuePaths(rejected)).toEqual(['sessions.0.sessionExercises.0.swappedFromExerciseId']);

    const nullSwap = validBackup();
    expect(nullSwap.sessions[0].sessionExercises[0].swappedFromExerciseId).toBeNull();
    expect(BackupSchema.safeParse(nullSwap).success).toBe(true);

    const bundled = validBackup();
    bundled.sessions[0].sessionExercises[0].swappedFromExerciseId = 'bundled:squat';
    expect(BackupSchema.safeParse(bundled).success).toBe(true);
  });
});

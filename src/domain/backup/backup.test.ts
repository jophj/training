import { afterEach, describe, expect, it } from 'vitest';
import { exportData } from '../../app/commands/exportData';
import { bootDatabase } from '../../db/boot';
import { createDb, type TrainingDb } from '../../db/schema';
import { BackupSchema } from './format';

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
    expect(parsed.formatVersion).toBe(1);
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

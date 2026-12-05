import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { replaceAllData } from '../../db/backupRepo';
import { createDb, type Exercise, type TrainingDb } from '../../db/schema';
import { CURRENT_FORMAT_VERSION } from '../../domain/backup/format';
import { parseBackup } from '../../domain/backup/parse';
import { flattenBackup } from '../../domain/backup/serialize';
import { exportData } from './exportData';
import { finishSession } from './finishSession';
import { logSet } from './logSet';
import { startFromTemplate } from './startFromTemplate';
import { createTemplate, deleteTemplate } from './templates';

// Phase 4 adds no Dexie version and no export format change (D-01): the shipped v1 file must carry
// workouts, template-started sessions and the cards' slot ids unchanged.

const opened: TrainingDb[] = [];

function freshDb(): TrainingDb {
  const database = createDb(`rt-${crypto.randomUUID()}`);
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

function exercise(id: string): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: null,
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

/** A database with a workout started, one set logged and the session finished. */
async function workoutWithFinishedSession() {
  const database = freshDb();
  await database.open();
  await database.exercises.bulkPut([exercise('ex1'), exercise('ex2'), exercise('ex3')]);
  const created = await createTemplate(
    database,
    { name: 'Push', label: 'Push', exerciseIds: ['ex1', 'ex2', 'ex3'] },
    () => 1_000,
  );
  if (created.kind !== 'created') throw new Error('workout must be created');
  const started = await startFromTemplate(database, created.templateId, () => 2_000);
  if (started.kind !== 'started') throw new Error('session must start');
  const [firstCard] = await database.sessionExercises
    .where('sessionId')
    .equals(started.sessionId)
    .sortBy('order');
  if (!firstCard) throw new Error('session must have cards');
  const logged = await logSet(
    database,
    {
      id: 'set-1',
      sessionId: started.sessionId,
      sessionExerciseId: firstCard.id,
      weightCentikg: 8000,
      reps: 5,
      rirHalves: 4,
      kind: 'normal',
    },
    () => 3_000,
  );
  if (logged.kind !== 'logged') throw new Error('set must log');
  const finished = await finishSession(database, started.sessionId);
  if (finished.kind !== 'finished') throw new Error('session must finish');
  return { database, templateId: created.templateId, sessionId: started.sessionId };
}

/** Exports `source` through the real export path and imports the file into a fresh database. */
async function roundTrip(source: TrainingDb): Promise<TrainingDb> {
  const { json } = await exportData(source, () => 10_000);
  const parsed = parseBackup(json);
  if (!parsed.ok) throw new Error(`export must parse, got ${parsed.reason}`);
  const target = freshDb();
  await target.open();
  await replaceAllData(target, flattenBackup(parsed.backup));
  return target;
}

describe('workouts and template sessions survive export and import (D-01)', () => {
  it('keeps the workout, the session links and the cards slot ids field by field', async () => {
    const { database, templateId, sessionId } = await workoutWithFinishedSession();

    const target = await roundTrip(database);

    expect(await target.templates.toArray()).toEqual(await database.templates.toArray());
    const template = await target.templates.get(templateId);
    expect(template?.slots.map((slot) => slot.exerciseId)).toEqual(['ex1', 'ex2', 'ex3']);
    expect(new Set(template?.slots.map((slot) => slot.slotId)).size).toBe(3);

    const before = await database.sessions.get(sessionId);
    const after = await target.sessions.get(sessionId);
    expect(after).toEqual(before);
    expect(after?.sourceTemplateId).toBe(templateId);
    expect(after?.baseSlots).toEqual(template?.slots);
    expect(after?.baseTemplateUpdatedAt).toBe(template?.updatedAt);

    const cardsBefore = (await database.sessionExercises.toArray()).sort(
      (a, b) => a.order - b.order,
    );
    const cardsAfter = (await target.sessionExercises.toArray()).sort((a, b) => a.order - b.order);
    expect(cardsAfter).toEqual(cardsBefore);
    expect(cardsAfter.map((card) => card.slotId)).toEqual(
      template?.slots.map((slot) => slot.slotId),
    );
  });

  it('keeps the schema at version 2 and the export format at 2', async () => {
    const { database } = await workoutWithFinishedSession();
    const { json } = await exportData(database, () => 10_000);

    expect(JSON.parse(json).formatVersion).toBe(2);
    expect(CURRENT_FORMAT_VERSION).toBe(2);
    expect(database.verno).toBe(2);
  });

  it('still exports and imports when the workout was deleted first, leaving a dangling sourceTemplateId', async () => {
    const { database, templateId, sessionId } = await workoutWithFinishedSession();
    expect(await deleteTemplate(database, templateId)).toMatchObject({ kind: 'deleted' });

    const target = await roundTrip(database);

    expect(await target.templates.count()).toBe(0);
    const imported = await target.sessions.get(sessionId);
    expect(imported?.sourceTemplateId).toBe(templateId);
    expect(imported?.baseSlots).toHaveLength(3);
    expect(await target.sessionExercises.count()).toBe(3);
  });
});

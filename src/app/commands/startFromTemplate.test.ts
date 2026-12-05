import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDb,
  type Exercise,
  type Session,
  type Template,
  type TrainingDb,
} from '../../db/schema';
import { startFromTemplate } from './startFromTemplate';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function exercise(id: string): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function session(
  id: string,
  label: string,
  startedAt: number,
  status: Session['status'] = 'finished',
): Session {
  return {
    id,
    label,
    labelKey: label.trim().toLowerCase(),
    status,
    startedAt,
    endedAt: status === 'finished' ? startedAt + 1000 : null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function template(slots: Template['slots'], label = 'Push'): Template {
  return {
    id: 't1',
    name: 'Push day',
    label,
    labelKey: label.trim().toLowerCase(),
    slots,
    createdAt: 100,
    updatedAt: 200,
  };
}

const THREE: Template['slots'] = [
  { slotId: 'sl1', exerciseId: 'ex1' },
  { slotId: 'sl2', exerciseId: 'ex2' },
  { slotId: 'sl3', exerciseId: 'ex3' },
];

async function seeded(tpl: Template, exerciseIds: readonly string[] = ['ex1', 'ex2', 'ex3']) {
  const database = await freshDb();
  await database.exercises.bulkPut(exerciseIds.map(exercise));
  await database.templates.put(tpl);
  return database;
}

describe('startFromTemplate', () => {
  it('writes the session and one card per slot, in saved order, with the slot ids', async () => {
    const database = await seeded(template(THREE));
    const outcome = await startFromTemplate(database, 't1', () => 5_000);

    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;
    const row = await database.sessions.get(outcome.sessionId);
    expect(row).toMatchObject({
      status: 'active',
      label: 'Push',
      labelKey: 'push',
      startedAt: 5_000,
      endedAt: null,
      sourceTemplateId: 't1',
      baseSlots: THREE,
      baseTemplateUpdatedAt: 200,
      durationSeconds: null,
    });
    expect(row?.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row?.timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const cards = await database.sessionExercises
      .where('sessionId')
      .equals(outcome.sessionId)
      .sortBy('order');
    expect(
      cards.map((card) => [card.order, card.exerciseId, card.slotId, card.swappedFromExerciseId]),
    ).toEqual([
      [0, 'ex1', 'sl1', null],
      [1, 'ex2', 'sl2', null],
      [2, 'ex3', 'sl3', null],
    ]);
  });

  it('takes the casing of the newest earlier session with the same label key', async () => {
    const database = await seeded(template(THREE, 'push'));
    await database.sessions.bulkPut([
      session('old1', 'PUSH', 1_000),
      session('old2', 'Push', 3_000),
      session('old3', 'pUsH', 2_000),
    ]);

    const outcome = await startFromTemplate(database, 't1', () => 9_000);

    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;
    expect((await database.sessions.get(outcome.sessionId))?.label).toBe('Push');
  });

  it('keeps the baseSlots as copies, not as the template slot objects', async () => {
    const database = await seeded(template(THREE));
    const outcome = await startFromTemplate(database, 't1');
    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;

    await database.templates.update('t1', { slots: [{ slotId: 'sl9', exerciseId: 'ex3' }] });

    expect((await database.sessions.get(outcome.sessionId))?.baseSlots).toEqual(THREE);
  });

  it('returns already_active with the active id and writes nothing', async () => {
    const database = await seeded(template(THREE));
    await database.sessions.put(session('live', 'Pull', 1_000, 'active'));

    const outcome = await startFromTemplate(database, 't1');

    expect(outcome).toEqual({ kind: 'already_active', sessionId: 'live' });
    expect(await database.sessions.count()).toBe(1);
    expect(await database.sessionExercises.count()).toBe(0);
  });

  it('returns not_found for a workout that does not exist', async () => {
    const database = await freshDb();

    expect(await startFromTemplate(database, 'missing')).toEqual({ kind: 'not_found' });
    expect(await database.sessions.count()).toBe(0);
  });

  it('returns empty for a workout with no slots and writes nothing', async () => {
    const database = await seeded(template([]));

    expect(await startFromTemplate(database, 't1')).toEqual({ kind: 'empty' });
    expect(await database.sessions.count()).toBe(0);
    expect(await database.sessionExercises.count()).toBe(0);
  });

  it('skips a later slot that repeats an exercise, in the cards and in baseSlots', async () => {
    const database = await seeded(
      template([
        { slotId: 'sl1', exerciseId: 'ex1' },
        { slotId: 'sl2', exerciseId: 'ex2' },
        { slotId: 'sl3', exerciseId: 'ex1' },
      ]),
    );

    const outcome = await startFromTemplate(database, 't1');

    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;
    const cards = await database.sessionExercises
      .where('sessionId')
      .equals(outcome.sessionId)
      .sortBy('order');
    expect(cards.map((card) => [card.order, card.exerciseId, card.slotId])).toEqual([
      [0, 'ex1', 'sl1'],
      [1, 'ex2', 'sl2'],
    ]);
    expect((await database.sessions.get(outcome.sessionId))?.baseSlots).toEqual([
      { slotId: 'sl1', exerciseId: 'ex1' },
      { slotId: 'sl2', exerciseId: 'ex2' },
    ]);
  });

  it('still writes a card for a slot whose exercise row does not exist', async () => {
    const database = await seeded(template(THREE), ['ex1', 'ex3']);

    const outcome = await startFromTemplate(database, 't1');

    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;
    const cards = await database.sessionExercises
      .where('sessionId')
      .equals(outcome.sessionId)
      .sortBy('order');
    expect(cards.map((card) => card.exerciseId)).toEqual(['ex1', 'ex2', 'ex3']);
  });

  it('rolls back the session when a write throws, and reports failed', async () => {
    const database = await seeded(template(THREE));
    vi.spyOn(database.sessionExercises, 'bulkAdd').mockRejectedValue(new Error('boom'));

    const outcome = await startFromTemplate(database, 't1');

    expect(outcome).toEqual({ kind: 'failed' });
    expect(await database.sessions.count()).toBe(0);
    expect(await database.sessionExercises.count()).toBe(0);
  });

  it('logs only the error name when a write throws', async () => {
    const database = await seeded(template(THREE));
    vi.spyOn(database.sessionExercises, 'bulkAdd').mockRejectedValue(new Error('Push day secret'));

    await startFromTemplate(database, 't1');

    const logged = JSON.stringify(vi.mocked(console.warn).mock.calls);
    expect(logged).not.toContain('Push day');
    expect(logged).not.toContain('secret');
  });
});

import { afterEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type Template,
  type TrainingDb,
} from '../../db/schema';
import { createTemplate, deleteTemplate, saveSessionAsTemplate, updateTemplate } from './templates';

const opened: TrainingDb[] = [];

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

/** A stored workout whose slots are `[slotId, exerciseId]` pairs. */
function template(id: string, slots: Array<[string, string]>, updatedAt = 1000): Template {
  return {
    id,
    name: 'Push',
    label: 'Push',
    labelKey: 'push',
    slots: slots.map(([slotId, exerciseId]) => ({ slotId, exerciseId })),
    createdAt: 1000,
    updatedAt,
  };
}

function session(id: string, status: Session['status'], sourceTemplateId: string | null): Session {
  return {
    id,
    label: 'Pull Day',
    labelKey: 'pull day',
    status,
    startedAt: 1000,
    endedAt: status === 'finished' ? 2000 : null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function card(id: string, sessionId: string, exerciseId: string, order: number): SessionExercise {
  return { id, sessionId, exerciseId, order, slotId: null, swappedFromExerciseId: null };
}

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut(['a', 'b', 'c'].map(exercise));
  return database;
}

/** Makes `write` reject with an error whose message carries a name that must never be logged. */
function rejectWith(spy: MockInstance): void {
  const error = new Error('Secret Push name');
  error.name = 'QuotaExceededError';
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  spy.mockRejectedValue(error);
}

function expectLoggedOnly(name: string) {
  const calls = vi.mocked(console.warn).mock.calls;
  expect(calls).toHaveLength(1);
  expect(calls[0]?.[1]).toBe(name);
  expect(JSON.stringify(calls)).not.toContain('Secret');
}

describe('createTemplate (TMPL-01)', () => {
  it('stores a cleaned name, the label with its key, and one slot per exercise in order', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: '  Push  day ',
      label: ' Push  Day',
      exerciseIds: ['b', 'a'],
    });

    expect(outcome.kind).toBe('created');
    const rows = await database.templates.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Push day', label: 'Push Day', labelKey: 'push day' });
    expect(rows[0]?.slots.map((slot) => slot.exerciseId)).toEqual(['b', 'a']);
    expect(new Set(rows[0]?.slots.map((slot) => slot.slotId)).size).toBe(2);
    expect(rows[0]?.createdAt).toBe(rows[0]?.updatedAt);
  });

  it('refuses an empty label before writing', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: 'Push',
      label: ' ',
      exerciseIds: ['a'],
    });

    expect(outcome).toEqual({ kind: 'invalid_label' });
    expect(await database.templates.count()).toBe(0);
  });

  it('refuses an empty name before writing', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: '  ',
      label: 'Push',
      exerciseIds: ['a'],
    });

    expect(outcome).toEqual({ kind: 'invalid_name' });
    expect(await database.templates.count()).toBe(0);
  });

  it('refuses a workout with no exercises', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: 'Push',
      label: 'Push',
      exerciseIds: [],
    });

    expect(outcome).toEqual({ kind: 'no_exercises' });
    expect(await database.templates.count()).toBe(0);
  });

  it('refuses the same exercise twice (D-05)', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: 'Push',
      label: 'Push',
      exerciseIds: ['a', 'a'],
    });

    expect(outcome).toEqual({ kind: 'duplicate_exercise' });
    expect(await database.templates.count()).toBe(0);
  });

  it('refuses an unknown exercise id and writes no row', async () => {
    const database = await freshDb();

    const outcome = await createTemplate(database, {
      name: 'Push',
      label: 'Push',
      exerciseIds: ['a', 'missing'],
    });

    expect(outcome).toEqual({ kind: 'exercise_not_found' });
    expect(await database.templates.count()).toBe(0);
  });

  it('cuts a 41-character name to 40 code points', async () => {
    const database = await freshDb();

    await createTemplate(database, { name: 'n'.repeat(41), label: 'Push', exerciseIds: ['a'] });

    const rows = await database.templates.toArray();
    expect(rows[0]?.name).toBe('n'.repeat(40));
  });

  it('returns failed and logs only the error name when the write throws', async () => {
    const database = await freshDb();
    rejectWith(vi.spyOn(database.templates, 'add'));

    const outcome = await createTemplate(database, {
      name: 'Secret Push name',
      label: 'Push',
      exerciseIds: ['a'],
    });

    expect(outcome).toEqual({ kind: 'failed' });
    expectLoggedOnly('QuotaExceededError');
  });
});

describe('updateTemplate (TMPL-02)', () => {
  const draft = (slotId: string | null, exerciseId: string) => ({ slotId, exerciseId });

  it('returns unchanged and keeps updatedAt when nothing differs', async () => {
    const database = await freshDb();
    await database.templates.add(
      template(
        't1',
        [
          ['s1', 'a'],
          ['s2', 'b'],
        ],
        1000,
      ),
    );

    const outcome = await updateTemplate(
      database,
      't1',
      { name: 'Push', label: 'Push', slots: [draft('s1', 'a'), draft('s2', 'b')] },
      () => 5000,
    );

    expect(outcome).toEqual({ kind: 'unchanged' });
    expect((await database.templates.get('t1'))?.updatedAt).toBe(1000);
  });

  it('renames without touching the label or its key', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    const outcome = await updateTemplate(
      database,
      't1',
      { name: 'Push A', label: 'Push', slots: [draft('s1', 'a')] },
      () => 5000,
    );

    expect(outcome).toEqual({ kind: 'updated' });
    expect(await database.templates.get('t1')).toMatchObject({
      name: 'Push A',
      label: 'Push',
      labelKey: 'push',
      updatedAt: 5000,
    });
  });

  it('recomputes labelKey when the label changes', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    await updateTemplate(
      database,
      't1',
      { name: 'Push', label: ' Upper  Body', slots: [draft('s1', 'a')] },
      () => 5000,
    );

    expect(await database.templates.get('t1')).toMatchObject({
      label: 'Upper Body',
      labelKey: 'upper body',
    });
  });

  it('gives a draft slot with a null slotId a new id', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    await updateTemplate(
      database,
      't1',
      { name: 'Push', label: 'Push', slots: [draft('s1', 'a'), draft(null, 'b')] },
      () => 5000,
    );

    const slots = (await database.templates.get('t1'))?.slots ?? [];
    expect(slots).toHaveLength(2);
    expect(slots[0]).toEqual({ slotId: 's1', exerciseId: 'a' });
    expect(slots[1]?.exerciseId).toBe('b');
    expect(slots[1]?.slotId).toMatch(/^[0-9A-Z]{26}$/);
  });

  it('gives a draft slotId that the stored row does not have a new id', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    await updateTemplate(
      database,
      't1',
      { name: 'Push', label: 'Push', slots: [draft('s1', 'a'), draft('not-stored', 'b')] },
      () => 5000,
    );

    const slots = (await database.templates.get('t1'))?.slots ?? [];
    expect(slots[1]?.slotId).not.toBe('not-stored');
    expect(slots[1]?.slotId).toMatch(/^[0-9A-Z]{26}$/);
  });

  it('keeps the stored slotId of every kept slot through a move', async () => {
    const database = await freshDb();
    await database.templates.add(
      template('t1', [
        ['s1', 'a'],
        ['s2', 'b'],
        ['s3', 'c'],
      ]),
    );

    await updateTemplate(
      database,
      't1',
      {
        name: 'Push',
        label: 'Push',
        slots: [draft('s3', 'c'), draft('s1', 'a'), draft('s2', 'b')],
      },
      () => 5000,
    );

    expect((await database.templates.get('t1'))?.slots).toEqual([
      { slotId: 's3', exerciseId: 'c' },
      { slotId: 's1', exerciseId: 'a' },
      { slotId: 's2', exerciseId: 'b' },
    ]);
  });

  it('bumps updatedAt past the old value when the clock has not moved', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']], 7000));

    await updateTemplate(
      database,
      't1',
      { name: 'Push A', label: 'Push', slots: [draft('s1', 'a')] },
      () => 7000,
    );

    expect((await database.templates.get('t1'))?.updatedAt).toBe(7001);
  });

  it('returns not_found for a missing workout', async () => {
    const database = await freshDb();

    const outcome = await updateTemplate(database, 'gone', {
      name: 'Push',
      label: 'Push',
      slots: [draft(null, 'a')],
    });

    expect(outcome).toEqual({ kind: 'not_found' });
    expect(await database.templates.count()).toBe(0);
  });

  it('refuses a repeated exercise and writes nothing', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    const outcome = await updateTemplate(database, 't1', {
      name: 'Push A',
      label: 'Push',
      slots: [draft('s1', 'a'), draft(null, 'a')],
    });

    expect(outcome).toEqual({ kind: 'duplicate_exercise' });
    expect((await database.templates.get('t1'))?.name).toBe('Push');
  });

  it('never stores one slotId twice', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    await updateTemplate(
      database,
      't1',
      { name: 'Push', label: 'Push', slots: [draft('s1', 'a'), draft('s1', 'b')] },
      () => 5000,
    );

    const slots = (await database.templates.get('t1'))?.slots ?? [];
    expect(new Set(slots.map((slot) => slot.slotId)).size).toBe(2);
    expect(slots[0]?.slotId).toBe('s1');
  });

  it('refuses empty name, empty label and no slots before reading', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    expect(
      await updateTemplate(database, 't1', { name: ' ', label: 'Push', slots: [draft('s1', 'a')] }),
    ).toEqual({ kind: 'invalid_name' });
    expect(
      await updateTemplate(database, 't1', { name: 'Push', label: ' ', slots: [draft('s1', 'a')] }),
    ).toEqual({ kind: 'invalid_label' });
    expect(
      await updateTemplate(database, 't1', { name: 'Push', label: 'Push', slots: [] }),
    ).toEqual({ kind: 'no_exercises' });
  });

  it('returns failed and logs only the error name when the write throws', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));
    rejectWith(vi.spyOn(database.templates, 'update'));

    const outcome = await updateTemplate(database, 't1', {
      name: 'Secret Push name',
      label: 'Push',
      slots: [draft('s1', 'a')],
    });

    expect(outcome).toEqual({ kind: 'failed' });
    expectLoggedOnly('QuotaExceededError');
  });
});

describe('deleteTemplate (D-04)', () => {
  it('removes the row', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));

    expect(await deleteTemplate(database, 't1')).toEqual({ kind: 'deleted' });
    expect(await database.templates.count()).toBe(0);
  });

  it('leaves a session that came from it with its dangling sourceTemplateId', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));
    await database.sessions.add(session('s1', 'finished', 't1'));

    await deleteTemplate(database, 't1');

    expect((await database.sessions.get('s1'))?.sourceTemplateId).toBe('t1');
  });

  it('returns not_found for a missing workout', async () => {
    const database = await freshDb();

    expect(await deleteTemplate(database, 'gone')).toEqual({ kind: 'not_found' });
  });

  it('returns failed and logs only the error name when the delete throws', async () => {
    const database = await freshDb();
    await database.templates.add(template('t1', [['s1', 'a']]));
    rejectWith(vi.spyOn(database.templates, 'delete'));

    expect(await deleteTemplate(database, 't1')).toEqual({ kind: 'failed' });
    expectLoggedOnly('QuotaExceededError');
  });
});

describe('saveSessionAsTemplate (TMPL-03)', () => {
  it('copies every card in order, zero-set cards included, under the session label', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'finished', null));
    // Stored out of order on purpose: the card `order` decides.
    await database.sessionExercises.bulkAdd([
      card('c3', 's1', 'c', 2),
      card('c1', 's1', 'a', 0),
      card('c2', 's1', 'b', 1),
    ]);

    const outcome = await saveSessionAsTemplate(database, 's1', '  Pull  A ', () => 9000);

    expect(outcome.kind).toBe('created');
    const rows = await database.templates.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: 'Pull A',
      label: 'Pull Day',
      labelKey: 'pull day',
      createdAt: 9000,
      updatedAt: 9000,
    });
    expect(rows[0]?.slots.map((slot) => slot.exerciseId)).toEqual(['a', 'b', 'c']);
    expect(new Set(rows[0]?.slots.map((slot) => slot.slotId)).size).toBe(3);
  });

  it('labels an unlabeled session and the new workout with the workout name', async () => {
    const database = await freshDb();
    await database.sessions.add({ ...session('s1', 'finished', null), label: '', labelKey: '' });
    await database.sessionExercises.add(card('c1', 's1', 'a', 0));

    const outcome = await saveSessionAsTemplate(database, 's1', '  Pull  A ', () => 9000);

    expect(outcome.kind).toBe('created');
    const rows = await database.templates.toArray();
    expect(rows[0]).toMatchObject({ name: 'Pull A', label: 'Pull A', labelKey: 'pull a' });
    expect(await database.sessions.get('s1')).toMatchObject({
      label: 'Pull A',
      labelKey: 'pull a',
    });
  });

  it('adopts the casing of an earlier session for an unlabeled session', async () => {
    const database = await freshDb();
    await database.sessions.bulkAdd([
      { ...session('s1', 'finished', null), label: '', labelKey: '', startedAt: 5000 },
      { ...session('old', 'finished', null), label: 'PULL A', labelKey: 'pull a', startedAt: 1000 },
    ]);
    await database.sessionExercises.add(card('c1', 's1', 'a', 0));

    await saveSessionAsTemplate(database, 's1', 'pull a', () => 9000);

    const rows = await database.templates.toArray();
    expect(rows[0]).toMatchObject({ label: 'PULL A', labelKey: 'pull a' });
    expect(await database.sessions.get('s1')).toMatchObject({
      label: 'PULL A',
      labelKey: 'pull a',
    });
  });

  it('refuses an active session', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'active', null));
    await database.sessionExercises.add(card('c1', 's1', 'a', 0));

    expect(await saveSessionAsTemplate(database, 's1', 'Pull')).toEqual({
      kind: 'session_active',
    });
    expect(await database.templates.count()).toBe(0);
  });

  it('returns not_found for an unknown session', async () => {
    const database = await freshDb();

    expect(await saveSessionAsTemplate(database, 'gone', 'Pull')).toEqual({ kind: 'not_found' });
  });

  it('refuses an empty name', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'finished', null));
    await database.sessionExercises.add(card('c1', 's1', 'a', 0));

    expect(await saveSessionAsTemplate(database, 's1', '   ')).toEqual({ kind: 'invalid_name' });
    expect(await database.templates.count()).toBe(0);
  });

  it('keeps one slot when a crafted session has the same exercise on two cards', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'finished', null));
    await database.sessionExercises.bulkAdd([
      card('c1', 's1', 'a', 0),
      card('c2', 's1', 'a', 1),
      card('c3', 's1', 'b', 2),
    ]);

    await saveSessionAsTemplate(database, 's1', 'Pull');

    const rows = await database.templates.toArray();
    expect(rows[0]?.slots.map((slot) => slot.exerciseId)).toEqual(['a', 'b']);
  });

  it('refuses a session with no cards', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'finished', null));

    expect(await saveSessionAsTemplate(database, 's1', 'Pull')).toEqual({ kind: 'no_exercises' });
  });

  it('returns failed and logs only the error name when the write throws', async () => {
    const database = await freshDb();
    await database.sessions.add(session('s1', 'finished', null));
    await database.sessionExercises.add(card('c1', 's1', 'a', 0));
    rejectWith(vi.spyOn(database.templates, 'add'));

    expect(await saveSessionAsTemplate(database, 's1', 'Secret Push name')).toEqual({
      kind: 'failed',
    });
    expectLoggedOnly('QuotaExceededError');
  });
});

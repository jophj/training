import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDb,
  type Session,
  type SetEntry,
  type Template,
  type TrainingDb,
} from '../../db/schema';
import { finishSession } from './finishSession';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`finish-${crypto.randomUUID()}`);
  opened.push(database);
  await database.open();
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

function session(id: string, status: Session['status'] = 'active'): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt: 1_000,
    endedAt: status === 'finished' ? 1_500 : null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function set(id: string, sessionId: string, index: number, loggedAt: number): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-se0`,
    exerciseId: 'ex1',
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

async function seed(database: TrainingDb, id: string, status: Session['status'], times: number[]) {
  await database.sessions.put(session(id, status));
  await database.sessionExercises.put({
    id: `${id}-se0`,
    sessionId: id,
    exerciseId: 'ex1',
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await database.sets.bulkPut(
    times.map((time, index) => set(`${id}-set${index}`, id, index, time)),
  );
}

describe('finishSession', () => {
  it('finishes at the last set and keeps the cards and sets', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [5_000, 9_000]);

    const outcome = await finishSession(database, 's1');

    expect(outcome).toEqual({ kind: 'finished', endedAt: 9_000, appliedChanges: 0 });
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'finished', endedAt: 9_000 });
    expect(await database.sessionExercises.count()).toBe(1);
    expect(await database.sets.count()).toBe(2);
  });

  it('stores durationSeconds from the start to the last logged set', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [500_000, 3_724_400]);

    expect(await finishSession(database, 's1')).toEqual({
      kind: 'finished',
      endedAt: 3_724_400,
      appliedChanges: 0,
    });
    expect(await database.sessions.get('s1')).toMatchObject({
      status: 'finished',
      endedAt: 3_724_400,
      durationSeconds: 3723,
    });
  });

  it('stores durationSeconds 8 for sets at 5_000 and 9_000 from a start at 1_000', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [5_000, 9_000]);

    await finishSession(database, 's1');

    expect((await database.sessions.get('s1'))?.durationSeconds).toBe(8);
  });

  it('stores durationSeconds 0 when the last set was logged before startedAt', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [400]);

    await finishSession(database, 's1');

    expect((await database.sessions.get('s1'))?.durationSeconds).toBe(0);
  });

  it('leaves the stored durationSeconds of an already finished session unchanged', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'finished', [1_200]);
    await database.sessions.update('s1', { durationSeconds: 77 });

    expect(await finishSession(database, 's1')).toEqual({ kind: 'not_active' });
    expect((await database.sessions.get('s1'))?.durationSeconds).toBe(77);
  });

  it('ends at the largest loggedAt even when a later index has an earlier loggedAt', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', [9_000, 5_000, 7_000]);

    expect(await finishSession(database, 's1')).toEqual({
      kind: 'finished',
      endedAt: 9_000,
      appliedChanges: 0,
    });
  });

  it('returns not_active for a finished session and changes nothing', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'finished', [1_200]);

    expect(await finishSession(database, 's1')).toEqual({ kind: 'not_active' });
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'finished', endedAt: 1_500 });
    expect(await database.sets.count()).toBe(1);
  });

  it('returns not_active for a session that does not exist', async () => {
    const database = await freshDb();

    expect(await finishSession(database, 'missing')).toEqual({ kind: 'not_active' });
  });

  it('discards a session with zero sets and leaves no session or card rows', async () => {
    const database = await freshDb();
    await seed(database, 's1', 'active', []);
    await seed(database, 's2', 'finished', [1_200]);

    expect(await finishSession(database, 's1')).toEqual({ kind: 'discarded' });

    expect(await database.sessions.get('s1')).toBeUndefined();
    expect(await database.sessionExercises.where('sessionId').equals('s1').count()).toBe(0);
    // Another session is untouched.
    expect(await database.sessions.get('s2')).toBeTruthy();
    expect(await database.sessionExercises.where('sessionId').equals('s2').count()).toBe(1);
    expect(await database.sets.count()).toBe(1);
  });
});

describe('finishSession with saved-workout changes', () => {
  const SLOT1 = { slotId: 's1', exerciseId: 'A' };
  const SLOT2 = { slotId: 's2', exerciseId: 'B' };
  const SLOT3 = { slotId: 's3', exerciseId: 'C' };
  const SLOTS = [SLOT1, SLOT2, SLOT3];
  const TEMPLATE: Template = {
    id: 'tpl',
    name: 'Push',
    label: 'Push',
    labelKey: 'push',
    slots: SLOTS,
    createdAt: 100,
    updatedAt: 200,
  };

  /** An active session from 'tpl' with B removed: cards s1:A and s3:C, one set each. */
  async function seedFromTemplate(
    database: TrainingDb,
    options: { template?: boolean; sets?: boolean } = {},
  ) {
    const { template = true, sets = true } = options;
    if (template) await database.templates.put(TEMPLATE);
    await database.sessions.put({
      ...session('s1'),
      sourceTemplateId: 'tpl',
      baseSlots: SLOTS,
      baseTemplateUpdatedAt: TEMPLATE.updatedAt,
      durationSeconds: null,
    });
    for (const [order, card] of [
      { slotId: 's1', exerciseId: 'A' },
      { slotId: 's3', exerciseId: 'C' },
    ].entries()) {
      await database.sessionExercises.put({
        id: `c${order}`,
        sessionId: 's1',
        exerciseId: card.exerciseId,
        order,
        slotId: card.slotId,
        swappedFromExerciseId: null,
      });
      if (sets) {
        await database.sets.put({
          ...set(`set${order}`, 's1', 0, 5_000 + order),
          sessionExerciseId: `c${order}`,
          exerciseId: card.exerciseId,
        });
      }
    }
  }

  it('applies an accepted removal inside the finish and counts it', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);

    const outcome = await finishSession(database, 's1', {
      acceptedChangeKeys: ['removed:s2'],
      now: () => 7_000,
    });

    expect(outcome).toEqual({ kind: 'finished', endedAt: 5_001, appliedChanges: 1 });
    const saved = await database.templates.get('tpl');
    expect(saved?.slots).toEqual([SLOT1, SLOT3]);
    expect(saved?.updatedAt).toBe(7_000);
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'finished' });
  });

  it('does not write the workout when no key is accepted', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    const put = vi.spyOn(database.templates, 'put');

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: [] });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 0 });
    expect(put).not.toHaveBeenCalled();
    expect(await database.templates.get('tpl')).toEqual(TEMPLATE);
  });

  it('ignores an accepted key that is not among the offered changes', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    const put = vi.spyOn(database.templates, 'put');

    const outcome = await finishSession(database, 's1', {
      acceptedChangeKeys: ['removed:s1', 'swapped:s3', 'added:Z', 'nonsense'],
    });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 0 });
    expect(put).not.toHaveBeenCalled();
    expect(await database.templates.get('tpl')).toEqual(TEMPLATE);
  });

  it('finishes plainly when the saved workout was deleted', async () => {
    const database = await freshDb();
    await seedFromTemplate(database, { template: false });
    const put = vi.spyOn(database.templates, 'put');

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: ['removed:s2'] });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 0 });
    expect(put).not.toHaveBeenCalled();
    expect(await database.templates.count()).toBe(0);
  });

  it('only applies changes whose slot still exists in the edited workout', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    // Edited since the session started: s2 is gone already.
    await database.templates.put({ ...TEMPLATE, slots: [SLOT1, SLOT3] });
    const put = vi.spyOn(database.templates, 'put');

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: ['removed:s2'] });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 0 });
    expect(put).not.toHaveBeenCalled();
  });

  it('discards a session with no sets and leaves the workout alone, whatever keys are given', async () => {
    const database = await freshDb();
    await seedFromTemplate(database, { sets: false });

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: ['removed:s2'] });

    expect(outcome).toEqual({ kind: 'discarded' });
    expect(await database.sessions.get('s1')).toBeUndefined();
    expect(await database.templates.get('tpl')).toEqual(TEMPLATE);
  });

  it('rolls the whole finish back when the workout write fails', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    vi.spyOn(database.templates, 'put').mockRejectedValue(new Error('write failed'));

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: ['removed:s2'] });

    expect(outcome).toEqual({ kind: 'failed' });
    expect(await database.sessions.get('s1')).toMatchObject({ status: 'active', endedAt: null });
    expect(await database.templates.get('tpl')).toEqual(TEMPLATE);
  });

  it('applies the addition and minted slot id for an added exercise with sets', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    await database.sessionExercises.put({
      id: 'c9',
      sessionId: 's1',
      exerciseId: 'N',
      order: 5,
      slotId: null,
      swappedFromExerciseId: null,
    });
    await database.sets.put({
      ...set('setN', 's1', 0, 6_000),
      sessionExerciseId: 'c9',
      exerciseId: 'N',
    });

    const outcome = await finishSession(database, 's1', { acceptedChangeKeys: ['added:N'] });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 1 });
    const slots = (await database.templates.get('tpl'))?.slots ?? [];
    expect(slots.map((slot) => slot.exerciseId)).toEqual(['A', 'B', 'C', 'N']);
    expect(slots[3]?.slotId).toMatch(/^[0-9A-Z]{26}$/);
  });

  it('applies an exchange of two exercises between two slots and counts both swaps', async () => {
    const database = await freshDb();
    await database.templates.put(TEMPLATE);
    await database.sessions.put({
      ...session('s1'),
      sourceTemplateId: 'tpl',
      baseSlots: SLOTS,
      baseTemplateUpdatedAt: TEMPLATE.updatedAt,
      durationSeconds: null,
    });
    // s1 now holds B and s2 holds A.
    for (const [order, card] of [
      { slotId: 's1', exerciseId: 'B' },
      { slotId: 's2', exerciseId: 'A' },
      { slotId: 's3', exerciseId: 'C' },
    ].entries()) {
      await database.sessionExercises.put({
        id: `c${order}`,
        sessionId: 's1',
        exerciseId: card.exerciseId,
        order,
        slotId: card.slotId,
        swappedFromExerciseId: null,
      });
      await database.sets.put({
        ...set(`set${order}`, 's1', 0, 5_000 + order),
        sessionExerciseId: `c${order}`,
        exerciseId: card.exerciseId,
      });
    }

    const outcome = await finishSession(database, 's1', {
      acceptedChangeKeys: ['swapped:s1', 'swapped:s2'],
      now: () => 7_000,
    });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 2 });
    const slots = (await database.templates.get('tpl'))?.slots ?? [];
    expect(slots.map((slot) => `${slot.slotId}:${slot.exerciseId}`)).toEqual([
      's1:B',
      's2:A',
      's3:C',
    ]);
  });

  it('counts only the changes that took effect', async () => {
    const database = await freshDb();
    await seedFromTemplate(database);
    // Offered: removed s2. A swap that cannot hold is accepted too and must not be counted.
    const outcome = await finishSession(database, 's1', {
      acceptedChangeKeys: ['removed:s2', 'swapped:s1'],
    });

    expect(outcome).toMatchObject({ kind: 'finished', appliedChanges: 1 });
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSearchDocs } from '../../db/exerciseRepo';
import { createDb, type TrainingDb } from '../../db/schema';
import { createExerciseIndex, searchExercises } from '../../domain/exercises/search';
import { createExercise, updateExercise } from './createExercise';
import { logSet } from './logSet';
import { bundledExerciseId, seedBundledExercises } from './seedExercises';
import { startSession } from './startSession';

const opened: TrainingDb[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function freshDb(seed = false): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  if (seed) await seedBundledExercises(database);
  return database;
}

const LANDMINE = {
  name: 'Landmine Press',
  equipment: 'barbell',
  primaryMuscle: 'shoulders',
  loadType: 'external' as const,
};

describe('createExercise (EXER-03)', () => {
  it('stores a cleaned name, its key and a custom row', async () => {
    const database = await freshDb();

    const outcome = await createExercise(database, { ...LANDMINE, name: '  Landmine   Press ' });

    expect(outcome.kind).toBe('created');
    const rows = await database.exercises.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: 'Landmine Press',
      nameKey: 'landmine press',
      equipment: 'barbell',
      primaryMuscle: 'shoulders',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    if (outcome.kind === 'created') expect(rows[0]?.id).toBe(outcome.exerciseId);
  });

  it('cuts a long name at 60 code points without splitting a surrogate pair', async () => {
    const database = await freshDb();
    const name = `${'a'.repeat(59)}\u{1F3CB}\u{1F3CB}`;

    expect((await createExercise(database, { ...LANDMINE, name })).kind).toBe('created');

    const stored = (await database.exercises.toArray())[0]?.name ?? '';
    expect(Array.from(stored)).toHaveLength(60);
    expect(stored.endsWith('\u{1F3CB}')).toBe(true);
    expect(stored).not.toMatch(/[\uD800-\uDBFF]$/);
  });

  it('refuses an empty or whitespace name and writes nothing', async () => {
    const database = await freshDb();

    expect((await createExercise(database, { ...LANDMINE, name: '' })).kind).toBe('invalid');
    expect((await createExercise(database, { ...LANDMINE, name: '  \t ' })).kind).toBe('invalid');

    expect(await database.exercises.count()).toBe(0);
  });

  it('refuses equipment, a muscle or a load type outside the vocabulary', async () => {
    const database = await freshDb();

    expect((await createExercise(database, { ...LANDMINE, equipment: 'sofa' })).kind).toBe(
      'invalid',
    );
    expect((await createExercise(database, { ...LANDMINE, primaryMuscle: 'wings' })).kind).toBe(
      'invalid',
    );
    expect(
      (await createExercise(database, { ...LANDMINE, loadType: 'assisted' as 'external' })).kind,
    ).toBe('invalid');

    expect(await database.exercises.count()).toBe(0);
  });

  it('returns duplicate with the existing id for a name equal to a custom exercise', async () => {
    const database = await freshDb();
    const first = await createExercise(database, LANDMINE);

    const second = await createExercise(database, { ...LANDMINE, name: ' LANDMINE  press' });

    expect(first.kind).toBe('created');
    expect(second.kind).toBe('duplicate');
    if (first.kind === 'created' && second.kind === 'duplicate') {
      expect(second.existingId).toBe(first.exerciseId);
    }
    expect(await database.exercises.count()).toBe(1);
  });

  it('returns duplicate for a name equal to a bundled exercise', async () => {
    const database = await freshDb(true);
    const before = await database.exercises.count();

    const outcome = await createExercise(database, { ...LANDMINE, name: 'barbell bench press' });

    expect(outcome.kind).toBe('duplicate');
    expect(outcome.kind === 'duplicate' ? outcome.existingId : '').toBe(
      bundledExerciseId('Barbell_Bench_Press_-_Medium_Grip'),
    );
    expect(await database.exercises.count()).toBe(before);
  });

  it('ignores archived exercises when checking for duplicates', async () => {
    const database = await freshDb();
    const first = await createExercise(database, LANDMINE);
    if (first.kind !== 'created') throw new Error('setup failed');
    await database.exercises.update(first.exerciseId, { archivedAt: 1000 });

    const second = await createExercise(database, LANDMINE);

    expect(second.kind).toBe('created');
    expect(await database.exercises.count()).toBe(2);
  });

  it('creates exactly one row when called twice in parallel with the same name', async () => {
    const database = await freshDb();

    const outcomes = await Promise.all([
      createExercise(database, LANDMINE),
      createExercise(database, LANDMINE),
    ]);

    expect(
      outcomes
        .map((outcome) => outcome.kind)
        .sort()
        .join(','),
    ).toBe('created,duplicate');
    expect(await database.exercises.count()).toBe(1);
  });

  it('returns failed, logging only the error name, when the database cannot be written', async () => {
    const database = await freshDb();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    database.close();

    const outcome = await createExercise(database, LANDMINE);

    expect(outcome.kind).toBe('failed');
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Landmine');
  });
});

describe('custom and bundled exercises share one path (assumption delta)', () => {
  it('searches, starts a session and logs a set identically for both', async () => {
    const database = await freshDb(true);
    const created = await createExercise(database, LANDMINE);
    if (created.kind !== 'created') throw new Error('setup failed');
    const customId = created.exerciseId;
    const bundledId = bundledExerciseId('Barbell_Bench_Press_-_Medium_Grip');

    const index = createExerciseIndex(await loadSearchDocs(database));
    expect(searchExercises(index, 'landmine press')).toContain(customId);
    expect(searchExercises(index, 'barbell bench press')).toContain(bundledId);

    const outcomes: Array<{ started: string; logged: string; setKeys: string[] }> = [];
    for (const exerciseId of [customId, bundledId]) {
      const started = await startSession(database, { label: 'Push', exerciseId });
      expect(started.kind).toBe('started');
      if (started.kind !== 'started') throw new Error('start failed');
      const card = await database.sessionExercises
        .where('sessionId')
        .equals(started.sessionId)
        .first();
      expect(card?.exerciseId).toBe(exerciseId);
      const logged = await logSet(database, {
        id: `set-${exerciseId}`,
        sessionId: started.sessionId,
        sessionExerciseId: card?.id ?? '',
        weightCentikg: 8250,
        reps: 7,
        rirHalves: 1,
        kind: 'normal',
      });
      outcomes.push({
        started: started.kind,
        logged: logged.kind,
        setKeys: logged.kind === 'logged' ? Object.keys(logged.set).sort() : [],
      });
      // Finish the session so the next start is allowed.
      await database.sessions.update(started.sessionId, {
        status: 'finished',
        endedAt: Date.now(),
      });
    }

    expect(outcomes[0]).toEqual(outcomes[1]);
    expect(outcomes[0]?.logged).toBe('logged');
    const [customRow, bundledRow] = await database.exercises.bulkGet([customId, bundledId]);
    expect(Object.keys(customRow ?? {}).sort()).toEqual(Object.keys(bundledRow ?? {}).sort());
  });
});

describe('updateExercise', () => {
  it('keeps legacy fields and accepts the exercise’s own normalized name', async () => {
    const database = await freshDb();
    const created = await createExercise(database, LANDMINE);
    if (created.kind !== 'created') throw new Error('setup failed');
    const id = created.exerciseId;
    const legacy = { equipment: null, primaryMuscle: 'back', loadType: 'assisted' } as const;
    await database.exercises.update(id, legacy);

    expect(await updateExercise(database, id, { ...legacy, name: ' LANDMINE  Press ' })).toEqual({
      kind: 'updated',
      name: 'LANDMINE Press',
    });
    expect(await database.exercises.get(id)).toMatchObject({
      ...legacy,
      name: 'LANDMINE Press',
      nameKey: 'landmine press',
    });
  });

  it('rejects edits to bundled, archived or missing exercises', async () => {
    const database = await freshDb(true);
    const bundledId = bundledExerciseId('Barbell_Bench_Press_-_Medium_Grip');
    const bundled = await database.exercises.get(bundledId);
    const created = await createExercise(database, LANDMINE);
    if (created.kind !== 'created') throw new Error('setup failed');
    await database.exercises.update(created.exerciseId, { archivedAt: 1 });
    const archived = await database.exercises.get(created.exerciseId);

    for (const id of [bundledId, created.exerciseId, 'missing']) {
      expect((await updateExercise(database, id, { ...LANDMINE, name: 'Renamed' })).kind).toBe(
        'failed',
      );
    }
    expect(await database.exercises.get(bundledId)).toEqual(bundled);
    expect(await database.exercises.get(created.exerciseId)).toEqual(archived);
    expect(await database.exercises.get('missing')).toBeUndefined();
  });
});

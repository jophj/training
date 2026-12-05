import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Exercise, type Session, type TrainingDb } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { startSession } from './startSession';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.put(exercise('ex1'));
  return database;
}

afterEach(async () => {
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

async function counts(database: TrainingDb) {
  return {
    sessions: await database.sessions.count(),
    sessionExercises: await database.sessionExercises.count(),
  };
}

describe('startSession', () => {
  it('writes an active session and its first exercise in one go', async () => {
    const database = await freshDb();
    const at = new Date(2026, 11, 4, 18, 42).getTime();

    const outcome = await startSession(database, { label: 'Push', exerciseId: 'ex1' }, () => at);

    expect(outcome.kind).toBe('started');
    const sessions = await database.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      label: 'Push',
      labelKey: 'push',
      status: 'active',
      startedAt: at,
      endedAt: null,
      localDate: '2026-12-04',
      sourceTemplateId: null,
      baseSlots: null,
      baseTemplateUpdatedAt: null,
      durationSeconds: null,
    });
    const cards = await database.sessionExercises.toArray();
    expect(cards).toEqual([
      {
        id: expect.any(String),
        sessionId: sessions[0]?.id,
        exerciseId: 'ex1',
        order: 0,
        slotId: null,
        swappedFromExerciseId: null,
      },
    ]);
  });

  it('starts an unlabeled, empty session when no input is given', async () => {
    const database = await freshDb();

    const outcome = await startSession(database);

    expect(outcome.kind).toBe('started');
    const sessions = await database.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ label: '', labelKey: '', status: 'active' });
    expect(await counts(database)).toEqual({ sessions: 1, sessionExercises: 0 });
  });

  it('stores a label of only whitespace as an unlabeled session', async () => {
    const database = await freshDb();

    const outcome = await startSession(database, { label: '  ', exerciseId: 'ex1' });

    expect(outcome.kind).toBe('started');
    const started = await database.sessions.where('status').equals('active').first();
    expect(started).toMatchObject({ label: '', labelKey: '' });
  });

  it('keeps an unlabeled start unlabeled when earlier unlabeled sessions exist', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('s1', '', 1000), session('s2', '  ', 2000)]);

    await startSession(database);

    const started = await database.sessions.where('status').equals('active').first();
    expect(started).toMatchObject({ label: '', labelKey: '' });
  });

  it("stores ' push ' as 'Push' when an earlier session was labelled 'Push'", async () => {
    const database = await freshDb();
    await database.sessions.put(session('s1', 'Push', 1000));

    await startSession(database, { label: ' push ', exerciseId: 'ex1' });

    const started = await database.sessions.where('status').equals('active').first();
    expect(started?.label).toBe('Push');
    expect(started?.labelKey).toBe('push');
  });

  it('adopts the casing of the newest earlier session when there are several', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('s1', 'PUSH', 1000),
      session('s3', 'push', 500),
      session('s2', 'Push', 2000),
    ]);

    await startSession(database, { label: 'pUsH', exerciseId: 'ex1' });

    const started = await database.sessions.where('status').equals('active').first();
    expect(started?.label).toBe('Push');
  });

  it('breaks a startedAt tie between earlier sessions by id descending', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('s1', 'PUSH', 1000), session('s2', 'Push', 1000)]);

    await startSession(database, { label: 'push', exerciseId: 'ex1' });

    const started = await database.sessions.where('status').equals('active').first();
    expect(started?.label).toBe('Push');
  });

  it('returns already_active with the existing id and writes nothing while a session is active', async () => {
    const database = await freshDb();
    await database.sessions.put(session('live', 'Pull', 1000, 'active'));

    const outcome = await startSession(database, { label: 'Push', exerciseId: 'ex1' });

    expect(outcome).toEqual({ kind: 'already_active', sessionId: 'live' });
    expect(await counts(database)).toEqual({ sessions: 1, sessionExercises: 0 });
  });

  it('starts only one session when two starts run at the same time', async () => {
    const database = await freshDb();

    const outcomes = await Promise.all([
      startSession(database, { label: 'Push', exerciseId: 'ex1' }),
      startSession(database, { label: 'Push', exerciseId: 'ex1' }),
    ]);

    expect(outcomes.map((outcome) => outcome.kind).sort()).toEqual(['already_active', 'started']);
    expect(await counts(database)).toEqual({ sessions: 1, sessionExercises: 1 });
  });

  it('returns exercise_not_found for an unknown exercise and leaves no session row', async () => {
    const database = await freshDb();

    const outcome = await startSession(database, { label: 'Push', exerciseId: 'missing' });

    expect(outcome).toEqual({ kind: 'exercise_not_found' });
    expect(await counts(database)).toEqual({ sessions: 0, sessionExercises: 0 });
  });
});

describe('recentLabels', () => {
  it('returns an empty list on an empty database', async () => {
    const database = await freshDb();
    expect(await recentLabels(database)).toEqual([]);
  });

  it('returns one label per labelKey, newest startedAt first', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('s1', 'Legs', 1000),
      session('s2', 'Push', 2000),
      session('s3', 'Pull', 3000),
      session('s4', 'push', 4000),
    ]);

    expect(await recentLabels(database)).toEqual(['push', 'Pull', 'Legs']);
  });

  it('skips unlabeled sessions', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('s1', 'Push', 1000), session('s2', '', 2000)]);

    expect(await recentLabels(database)).toEqual(['Push']);
  });

  it('returns at most 8 labels', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut(
      Array.from({ length: 12 }, (_, i) => session(`s${i}`, `Day ${i}`, 1000 + i)),
    );

    const labels = await recentLabels(database);

    expect(labels).toHaveLength(8);
    expect(labels[0]).toBe('Day 11');
    expect(labels[7]).toBe('Day 4');
  });

  it('orders labels with equal startedAt by id descending', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('a', 'Alpha', 1000),
      session('c', 'Charlie', 1000),
      session('b', 'Bravo', 1000),
    ]);

    expect(await recentLabels(database)).toEqual(['Charlie', 'Bravo', 'Alpha']);
  });
});

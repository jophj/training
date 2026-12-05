import { afterEach, describe, expect, it } from 'vitest';
import { findBaseline } from '../../db/comparisonRepo';
import { lastTimeSets } from '../../db/prefillRepo';
import {
  createDb,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
  type TrainingDb,
} from '../../db/schema';
import { updateSet } from './historyEdit';

const opened: TrainingDb[] = [];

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

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1000,
    endedAt: 2000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    ...patch,
  };
}

function card(id: string, sessionId: string, exerciseId: string, order = 0): SessionExercise {
  return { id, sessionId, exerciseId, order, slotId: null, swappedFromExerciseId: null };
}

function setRow(
  id: string,
  patch: Partial<SetEntry> & Pick<SetEntry, 'sessionId' | 'sessionExerciseId'>,
): SetEntry {
  return {
    exerciseId: 'E',
    index: 0,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 1000,
    ...patch,
    id,
  };
}

async function openDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await database.exercises.bulkPut([exercise('E'), exercise('F')]);
  return database;
}

/**
 * Finished sessions P1 (older, startedAt 1000) and P2 (newer, startedAt 5000), both with exercise
 * E under the label 'Push'. P2 holds two sets of 80 kg x 8.
 */
async function twoFinished(): Promise<TrainingDb> {
  const database = await openDb();
  await database.sessions.bulkPut([
    session('P1', { startedAt: 1000, endedAt: 1100 }),
    session('P2', { startedAt: 5000, endedAt: 5100 }),
  ]);
  await database.sessionExercises.bulkPut([card('c1', 'P1', 'E'), card('c2', 'P2', 'E')]);
  await database.sets.bulkPut([
    setRow('p1s0', { sessionId: 'P1', sessionExerciseId: 'c1', index: 0, loggedAt: 1100 }),
    setRow('p2s0', { sessionId: 'P2', sessionExerciseId: 'c2', index: 0, loggedAt: 5050 }),
    setRow('p2s1', { sessionId: 'P2', sessionExerciseId: 'c2', index: 1, loggedAt: 5100 }),
  ]);
  return database;
}

describe('updateSet', () => {
  it('shows an edit of a past set in the next prefill and the next volume baseline', async () => {
    const database = await twoFinished();

    const outcome = await updateSet(database, 'p2s0', { weightCentikg: 8250 });

    expect(outcome).toEqual({ kind: 'updated' });
    const last = await lastTimeSets(database, 'E', 'none');
    expect(last.map((entry) => entry.sessionId)).toEqual(['P2', 'P2']);
    expect(last[0]?.weightCentikg).toBe(8250);
    const baseline = await findBaseline(database, 'push', 'none');
    expect(baseline?.session.id).toBe('P2');
    expect(baseline?.sets.find((entry) => entry.id === 'p2s0')?.weightCentikg).toBe(8250);
    const edited = await database.sets.get('p2s0');
    expect(edited?.loggedAt).toBe(5050);
    expect(edited?.index).toBe(0);
    expect(edited?.exerciseId).toBe('E');
  });

  it('refuses a set of the active session and leaves its value alone', async () => {
    const database = await twoFinished();
    await database.sessions.update('P2', { status: 'active', endedAt: null });

    const outcome = await updateSet(database, 'p2s0', { weightCentikg: 9000 });

    expect(outcome).toEqual({ kind: 'session_active' });
    expect((await database.sets.get('p2s0'))?.weightCentikg).toBe(8000);
  });

  it('returns not_found for a missing set', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'nope', { reps: 5 })).toEqual({ kind: 'not_found' });
  });

  it('returns invalid and writes nothing for an out-of-range or off-grid value', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'p2s0', { reps: 0 })).toEqual({ kind: 'invalid' });
    expect(await updateSet(database, 'p2s0', { reps: 2.5 })).toEqual({ kind: 'invalid' });
    expect(await updateSet(database, 'p2s0', { weightCentikg: 50001 })).toEqual({
      kind: 'invalid',
    });
    expect(await updateSet(database, 'p2s0', { rirHalves: 11 })).toEqual({ kind: 'invalid' });
    expect((await database.sets.get('p2s0'))?.reps).toBe(8);
  });

  it('returns unchanged for an empty or identical patch', async () => {
    const database = await twoFinished();

    expect(await updateSet(database, 'p2s0', {})).toEqual({ kind: 'unchanged' });
    expect(await updateSet(database, 'p2s0', { reps: 8, weightCentikg: 8000 })).toEqual({
      kind: 'unchanged',
    });
  });

  it('patches only the given fields', async () => {
    const database = await twoFinished();

    await updateSet(database, 'p2s1', { kind: 'warmup', rirHalves: 2 });

    const row = await database.sets.get('p2s1');
    expect(row).toEqual(
      setRow('p2s1', {
        sessionId: 'P2',
        sessionExerciseId: 'c2',
        index: 1,
        loggedAt: 5100,
        kind: 'warmup',
        rirHalves: 2,
      }),
    );
  });
});

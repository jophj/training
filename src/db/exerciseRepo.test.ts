import { afterEach, describe, expect, it } from 'vitest';
import { seedBundledExercises } from '../app/commands/seedExercises';
import { normalizeKey } from '../domain/keys';
import { loadCustomExercises, loadDoneBefore, loadSearchDocs } from './exerciseRepo';
import {
  createDb,
  type Exercise,
  type Session,
  type SetEntry,
  type SetKind,
  type TrainingDb,
} from './schema';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function exercise(id: string, name: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id,
    name,
    nameKey: normalizeKey(name),
    equipment: null,
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
    ...overrides,
  };
}

function session(id: string, startedAt: number, status: Session['status'] = 'finished'): Session {
  return {
    id,
    label: id,
    labelKey: id,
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

let counter = 0;
function setRow(
  sessionId: string,
  exerciseId: string,
  weightCentikg: number,
  reps: number,
  loggedAt: number,
  kind: SetKind = 'normal',
): SetEntry {
  counter += 1;
  return {
    id: `set-${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg,
    reps,
    rirHalves: 2,
    kind,
    loggedAt,
  };
}

describe('loadSearchDocs', () => {
  it('returns non-archived rows with catalogue aliases and boost for bundled rows only', async () => {
    const database = await freshDb();
    await seedBundledExercises(database);
    await database.exercises.put(exercise('mine', 'My Curl'));
    await database.exercises.put(exercise('hidden', 'Hidden Move', { archivedAt: 5 }));

    const docs = await loadSearchDocs(database);

    expect(docs).toHaveLength(740);
    expect(docs.find((entry) => entry.id === 'hidden')).toBeUndefined();
    const bench = docs.find((entry) => entry.id === 'bundled:Barbell_Bench_Press_-_Medium_Grip');
    expect(bench?.aliases).toContain('bench press');
    expect(bench?.boost).toBe(2);
    expect(bench?.source).toBe('bundled');
    const mine = docs.find((entry) => entry.id === 'mine');
    expect(mine?.aliases).toEqual([]);
    expect(mine?.boost).toBe(1);
    expect(mine?.source).toBe('custom');
  });
});

describe('loadDoneBefore', () => {
  it('ignores active sessions', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('live', 1000, 'active')]);
    await database.sets.add(setRow('live', 'ex1', 10000, 5, 1100));

    expect((await loadDoneBefore(database)).size).toBe(0);
  });

  it('uses the newest finished session that contains the exercise', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('old', 1000), session('new', 5000)]);
    await database.sets.bulkAdd([
      setRow('old', 'ex1', 20000, 5, 1100),
      setRow('new', 'ex1', 10000, 8, 5100),
    ]);

    const map = await loadDoneBefore(database);

    expect(map.get('ex1')?.lastDoneAt).toBe(5100);
    expect(map.get('ex1')?.topSet.weightCentikg).toBe(10000);
    expect(map.get('ex1')?.topSet.reps).toBe(8);
  });

  it('takes the heaviest non-warm-up set and breaks a tie by more reps', async () => {
    const database = await freshDb();
    await database.sessions.put(session('s', 1000));
    await database.sets.bulkAdd([
      setRow('s', 'ex1', 30000, 3, 1100, 'warmup'),
      setRow('s', 'ex1', 8000, 10, 1200),
      setRow('s', 'ex1', 10000, 5, 1300),
      setRow('s', 'ex1', 10000, 7, 1400),
      setRow('s', 'ex1', 10000, 6, 1500),
    ]);

    const map = await loadDoneBefore(database);

    expect(map.get('ex1')?.topSet.weightCentikg).toBe(10000);
    expect(map.get('ex1')?.topSet.reps).toBe(7);
    expect(map.get('ex1')?.lastDoneAt).toBe(1500);
  });

  it('falls back to the heaviest warm-up when only warm-ups exist', async () => {
    const database = await freshDb();
    await database.sessions.put(session('s', 1000));
    await database.sets.bulkAdd([
      setRow('s', 'ex1', 4000, 10, 1100, 'warmup'),
      setRow('s', 'ex1', 6000, 5, 1200, 'warmup'),
    ]);

    const map = await loadDoneBefore(database);

    expect(map.get('ex1')?.topSet.weightCentikg).toBe(6000);
    expect(map.get('ex1')?.topSet.reps).toBe(5);
  });

  it('keeps one entry per exercise and does not mix sessions', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('a', 1000), session('b', 2000)]);
    await database.sets.bulkAdd([
      setRow('a', 'ex1', 20000, 5, 1100),
      setRow('a', 'ex2', 5000, 12, 1200),
      setRow('b', 'ex1', 10000, 5, 2100),
    ]);

    const map = await loadDoneBefore(database);

    expect([...map.keys()].sort().join(',')).toBe('ex1,ex2');
    expect(map.get('ex1')?.topSet.weightCentikg).toBe(10000);
    expect(map.get('ex2')?.topSet.weightCentikg).toBe(5000);
  });

  it('is empty when there are no sessions', async () => {
    const database = await freshDb();

    expect((await loadDoneBefore(database)).size).toBe(0);
  });
});

describe('loadCustomExercises', () => {
  it('returns only non-archived custom rows, ordered by name ignoring case', async () => {
    const database = await freshDb();
    await database.exercises.bulkPut([
      exercise('z', 'Zercher Squat'),
      exercise('c', 'Cable Row'),
      exercise('b', 'bent row'),
      exercise('a', 'Archived Curl', { archivedAt: 1000 }),
      exercise('bundled:x', 'Barbell Bench Press', { source: 'bundled', sourceId: 'x' }),
    ]);

    const rows = await loadCustomExercises(database);

    expect(rows.map((row) => row.name)).toEqual(['bent row', 'Cable Row', 'Zercher Squat']);
  });
});

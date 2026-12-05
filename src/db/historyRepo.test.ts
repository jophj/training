import { afterEach, describe, expect, it } from 'vitest';
import { formatDuration, formatStatDuration, historyCopy } from '../ui/copy/history';
import { lastFinishedSession, loadHistoryPage, summarizeSessions } from './historyRepo';
import { createDb, type Exercise, type Session, type SetEntry, type TrainingDb } from './schema';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function openDb(): Promise<TrainingDb> {
  const database = createDb(`history-${opened.length}-${Math.random()}`);
  opened.push(database);
  await database.open();
  return database;
}

function exercise(id: string, loadType: Exercise['loadType'] = 'external'): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

const MINUTE = 60_000;

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1_000_000,
    endedAt: 1_000_000 + 30 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

let counter = 0;

function setRow(sessionId: string, patch: Partial<SetEntry> = {}): SetEntry {
  counter += 1;
  return {
    id: `set${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-card`,
    exerciseId: 'bench',
    index: counter,
    weightCentikg: 10_000,
    reps: 10,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 1_000_000 + MINUTE,
    ...patch,
  };
}

describe('lastFinishedSession', () => {
  it('returns null when nothing is stored', async () => {
    const database = await openDb();

    expect(await lastFinishedSession(database)).toBeNull();
  });

  it('picks the newest finished session by startedAt', async () => {
    const database = await openDb();
    await database.sessions.bulkPut([
      session('old', { startedAt: 1_000 }),
      session('new', { startedAt: 9_000 }),
      session('mid', { startedAt: 5_000 }),
    ]);

    const last = await lastFinishedSession(database);

    expect(last?.session.id).toBe('new');
  });

  it('breaks equal startedAt by the larger id', async () => {
    const database = await openDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 7_000 }),
      session('c', { startedAt: 7_000 }),
      session('b', { startedAt: 7_000 }),
    ]);

    const last = await lastFinishedSession(database);

    expect(last?.session.id).toBe('c');
  });

  it('skips the active session even when it is newer', async () => {
    const database = await openDb();
    await database.sessions.bulkPut([
      session('done', { startedAt: 1_000 }),
      session('live', { startedAt: 9_000, status: 'active', endedAt: null }),
    ]);

    const last = await lastFinishedSession(database);

    expect(last?.session.id).toBe('done');
  });

  it('returns null with only an active session', async () => {
    const database = await openDb();
    await database.sessions.put(session('live', { status: 'active', endedAt: null }));

    expect(await lastFinishedSession(database)).toBeNull();
  });

  it('carries the figures of the picked session', async () => {
    const database = await openDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('only'));
    await database.sets.bulkPut([
      setRow('only', { weightCentikg: 8_000, reps: 5 }),
      setRow('only', { weightCentikg: 4_000, reps: 10, kind: 'warmup' }),
    ]);

    const last = await lastFinishedSession(database);

    expect(last?.figures).toEqual({ volumeCentikg: 40_000, workingSets: 1, durationMinutes: 30 });
  });
});

describe('summarizeSessions', () => {
  it('returns an empty list for no sessions', async () => {
    const database = await openDb();

    expect(await summarizeSessions(database, [])).toEqual([]);
  });

  it('gives each session its own figures, in input order', async () => {
    const database = await openDb();
    await database.exercises.put(exercise('bench'));
    const first = session('first', { startedAt: 1_000_000, endedAt: 1_000_000 + 45 * MINUTE });
    const second = session('second', { startedAt: 2_000_000, endedAt: 2_000_000 + 10 * MINUTE });
    await database.sessions.bulkPut([first, second]);
    await database.sets.bulkPut([
      setRow('first', { weightCentikg: 10_000, reps: 10 }),
      setRow('first', { weightCentikg: 10_000, reps: 10 }),
      setRow('second', { weightCentikg: 5_000, reps: 4 }),
    ]);

    const summaries = await summarizeSessions(database, [second, first]);

    expect(summaries.map((entry) => entry.session.id)).toEqual(['second', 'first']);
    expect(summaries[0]?.figures).toEqual({
      volumeCentikg: 20_000,
      workingSets: 1,
      durationMinutes: 10,
    });
    expect(summaries[1]?.figures).toEqual({
      volumeCentikg: 200_000,
      workingSets: 2,
      durationMinutes: 45,
    });
  });

  it('counts a session whose exercise row is missing as an external load', async () => {
    const database = await openDb();
    await database.bodyweights.put({ id: 'bw', measuredAt: 1, weightCentikg: 8_000 });
    const entry = session('orphan');
    await database.sessions.put(entry);
    // No exercise row exists for 'gone', so bodyweight must not be added to the 50 kg load.
    await database.sets.put(
      setRow('orphan', { exerciseId: 'gone', weightCentikg: 5_000, reps: 10 }),
    );

    const [summary] = await summarizeSessions(database, [entry]);

    expect(summary?.figures.volumeCentikg).toBe(50_000);
  });

  it('adds the bodyweight in force on the session date to a bodyweight exercise', async () => {
    const database = await openDb();
    await database.exercises.put(exercise('pullup', 'bodyweight'));
    await database.bodyweights.bulkPut([
      { id: 'bw1', measuredAt: Date.UTC(2026, 10, 20, 8), weightCentikg: 8_000 },
      { id: 'bw2', measuredAt: Date.UTC(2026, 11, 3, 8), weightCentikg: 9_000 },
    ]);
    const entry = session('bw', { localDate: '2026-12-01' });
    await database.sessions.put(entry);
    await database.sets.put(setRow('bw', { exerciseId: 'pullup', weightCentikg: 1_000, reps: 10 }));

    const [summary] = await summarizeSessions(database, [entry]);

    // (80 kg bodyweight on 1 Dec + 10 kg added) x 10 reps; the later 90 kg entry is not used.
    expect(summary?.figures.volumeCentikg).toBe(90_000);
  });

  it('ends a session with no endedAt at its last logged set', async () => {
    const database = await openDb();
    await database.exercises.put(exercise('bench'));
    const entry = session('imported', { startedAt: 1_000_000, endedAt: null });
    await database.sessions.put(entry);
    await database.sets.bulkPut([
      setRow('imported', { loggedAt: 1_000_000 + 10 * MINUTE }),
      setRow('imported', { loggedAt: 1_000_000 + 25 * MINUTE }),
    ]);

    const [summary] = await summarizeSessions(database, [entry]);

    expect(summary?.figures.durationMinutes).toBe(25);
  });

  it('has a zero duration for a session with no endedAt and no sets', async () => {
    const database = await openDb();
    const entry = session('empty', { endedAt: null });
    await database.sessions.put(entry);

    const [summary] = await summarizeSessions(database, [entry]);

    expect(summary?.figures).toEqual({ volumeCentikg: 0, workingSets: 0, durationMinutes: 0 });
  });
});

describe('loadHistoryPage', () => {
  /** `count` finished sessions with ascending start times: s000 is the oldest. */
  async function seedFinished(database: TrainingDb, count: number) {
    await database.sessions.bulkPut(
      Array.from({ length: count }, (_, index) =>
        session(`s${String(index).padStart(3, '0')}`, { startedAt: 1_000 + index }),
      ),
    );
  }

  it('returns no rows and no more for an empty database', async () => {
    const database = await openDb();

    expect(await loadHistoryPage(database, 30)).toEqual({ rows: [], hasMore: false });
  });

  it('returns the newest 30 of 31 finished sessions and reports more', async () => {
    const database = await openDb();
    await seedFinished(database, 31);

    const page = await loadHistoryPage(database, 30);

    expect(page.rows).toHaveLength(30);
    expect(page.hasMore).toBe(true);
    expect(page.rows[0]?.session.id).toBe('s030');
    expect(page.rows[29]?.session.id).toBe('s001');
  });

  it('reports no more when exactly 30 finished sessions exist', async () => {
    const database = await openDb();
    await seedFinished(database, 30);

    const page = await loadHistoryPage(database, 30);

    expect(page.rows).toHaveLength(30);
    expect(page.hasMore).toBe(false);
  });

  it('breaks equal startedAt by the larger id first', async () => {
    const database = await openDb();
    await database.sessions.bulkPut([
      session('a', { startedAt: 7_000 }),
      session('c', { startedAt: 7_000 }),
      session('b', { startedAt: 7_000 }),
    ]);

    const page = await loadHistoryPage(database, 30);

    expect(page.rows.map((row) => row.session.id)).toEqual(['c', 'b', 'a']);
  });

  it('never lists the active session and does not count it toward more', async () => {
    const database = await openDb();
    await database.sessions.bulkPut([
      session('done-1', { startedAt: 1_000 }),
      session('done-2', { startedAt: 2_000 }),
      session('live', { startedAt: 9_000, status: 'active', endedAt: null }),
    ]);

    const page = await loadHistoryPage(database, 2);

    expect(page.rows.map((row) => row.session.id)).toEqual(['done-2', 'done-1']);
    expect(page.hasMore).toBe(false);
  });

  it('carries the figures of each row', async () => {
    const database = await openDb();
    await database.exercises.put(exercise('bench'));
    await database.sessions.put(session('only'));
    await database.sets.bulkPut([
      setRow('only', { weightCentikg: 8_000, reps: 5 }),
      setRow('only', { weightCentikg: 4_000, reps: 10, kind: 'warmup' }),
    ]);

    const page = await loadHistoryPage(database, 30);

    expect(page.rows[0]?.figures).toEqual({
      volumeCentikg: 40_000,
      workingSets: 1,
      durationMinutes: 30,
    });
  });
});

describe('duration formats', () => {
  it.each([
    [0, '0 min'],
    [59, '59 min'],
    [60, '1 h 0 min'],
    [72, '1 h 12 min'],
    [120, '2 h 0 min'],
  ])('formatDuration(%i) is %j', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });

  it.each([
    [0, '0'],
    [58, '58'],
    [60, '1 h 0'],
    [72, '1 h 12'],
  ])('formatStatDuration(%i) is %j', (minutes, text) => {
    expect(formatStatDuration(minutes)).toBe(text);
  });

  it('uses the singular set caption only for one set', () => {
    expect(historyCopy.stats.setsCaption(0)).toBe('sets');
    expect(historyCopy.stats.setsCaption(1)).toBe('set');
    expect(historyCopy.stats.setsCaption(17)).toBe('sets');
  });

  it('formats a history row figures line', () => {
    expect(historyCopy.list.rowFigures('8,120', 17, 58)).toBe('8,120 kg · 17 sets · 58 min');
  });
});

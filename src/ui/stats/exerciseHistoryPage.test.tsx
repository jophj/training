// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { render } from '../test/render';
import { exerciseHistoryPath } from './routes';

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'E Bench',
  nameKey: 'e bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;

function session(id: string, localDate: string, startedAt: number, patch: Partial<Session> = {}) {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 20 * MINUTE,
    localDate,
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    ...patch,
  } satisfies Session;
}

function entry(
  sessionId: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
  exerciseId = BENCH.id,
): SetEntry {
  return {
    id: `${sessionId}-s${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exerciseId}`,
    exerciseId,
    index,
    kind: 'normal',
    loggedAt,
    ...values,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates, db.bodyweights],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
        db.bodyweights.clear(),
      ]);
    },
  );
}

const NOV30 = Date.UTC(2026, 10, 30, 18, 0);
const DEC3 = Date.UTC(2026, 11, 3, 18, 0);

/** Push 30 Nov (80 × 8 RIR 2, 80 × 8 RIR 1) and Push 3 Dec (a warm-up, then 82.5 × 6 RIR 1). */
async function seedTwoSessions() {
  await db.sessions.bulkPut([
    session('push-nov', '2026-11-30', NOV30),
    session('push-dec', '2026-12-03', DEC3),
  ]);
  await db.sets.bulkPut([
    entry('push-nov', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, NOV30 + 5 * MINUTE),
    entry('push-nov', 1, { weightCentikg: 8000, reps: 8, rirHalves: 2 }, NOV30 + 10 * MINUTE),
    entry(
      'push-dec',
      0,
      { weightCentikg: 4000, reps: 10, rirHalves: 6, kind: 'warmup' },
      DEC3 + 3 * MINUTE,
    ),
    entry('push-dec', 1, { weightCentikg: 8250, reps: 6, rirHalves: 2 }, DEC3 + 8 * MINUTE),
  ]);
}

function open(id: string) {
  window.location.hash = `#${exerciseHistoryPath(id)}`;
  render(<App />);
}

describe('Exercise history page (HIST-03)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
    await bootDatabase(db, () => new Date(2026, 11, 5, 12, 0).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists the finished sessions newest first with every set and a link into History', async () => {
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    expect(screen.getByText('Barbell · Chest')).toBeTruthy();
    expect(screen.getByText('2 sessions')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();

    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);

    const first = within(cards[0] as HTMLElement);
    expect(first.getByText('Thu 3 Dec')).toBeTruthy();
    expect(first.getByText('Push')).toBeTruthy();
    // 82.5 × 6; the warm-up adds nothing.
    expect(first.getByText('495 kg')).toBeTruthy();
    expect(first.getByRole('img', { name: 'Warm-up' }).textContent).toBe('W');
    const link = first.getByRole('link', { name: 'Open session Thu 3 Dec, Push' });
    expect(link.getAttribute('href')?.endsWith('#/history/push-dec')).toBe(true);

    const second = within(cards[1] as HTMLElement);
    expect(second.getByText('Mon 30 Nov')).toBeTruthy();
    expect(second.getByText('1,280 kg')).toBeTruthy();
    expect(second.getAllByText('80')).toHaveLength(2);
  });
});

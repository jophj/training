// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import {
  db,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
} from '../../db/schema';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { statsCopy } from '../copy/stats';
import { render } from '../test/render';

// The read-only recap that #/history/:id opens (06-01), and the edit mode behind "Edit session".

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
}));

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'Test Bench',
  nameKey: 'test bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const ROW: Exercise = {
  id: 'test:row',
  name: 'Test Row',
  nameKey: 'test row',
  equipment: 'barbell',
  primaryMuscle: 'lats',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 18, 5);

function pushSession(patch: Partial<Session> = {}): Session {
  return {
    id: 'push-1',
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: START,
    endedAt: START + 20 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function card(
  exercise: Exercise | { id: string },
  order: number,
  sessionId = 'push-1',
): SessionExercise {
  return {
    id: `${sessionId}-${exercise.id}`,
    sessionId,
    exerciseId: exercise.id,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function setOf(
  id: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
  exerciseId = BENCH.id,
  sessionId = 'push-1',
): SetEntry {
  return {
    id,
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
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
      ]);
    },
  );
}

/** Push 18:05, Bench 80 × 8 RIR 2 and 80 × 8 RIR 1. */
async function seedPush() {
  await db.sessions.put(pushSession());
  await db.sessionExercises.put(card(BENCH, 0));
  await db.sets.bulkPut([
    setOf('s0', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, START + 5 * MINUTE),
    setOf('s1', 1, { weightCentikg: 8000, reps: 8, rirHalves: 2 }, START + 10 * MINUTE),
  ]);
}

async function openRecap() {
  window.location.hash = '#/history/push-1';
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
}

describe('History recap (06-01)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, ROW]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('opens a finished session as a read-only recap and switches to edit mode and back', async () => {
    await seedPush();
    await openRecap();

    expect(screen.getByRole('group', { name: 'Volume 1,280 kg' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Set 2: 80 kg × 8, RIR 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' })).toBeNull();
    expect(screen.queryByText(historyCopy.detail.hint)).toBeNull();
    const link = screen.getByRole('link', { name: statsCopy.e1rm.openHistory('Test Bench') });
    expect(link.getAttribute('href')).toMatch(
      new RegExp(`#/exercises/${encodeURIComponent('test:bench')}$`),
    );

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.menu }));
    const items = await screen.findAllByRole('menuitem');
    expect(items[0]?.textContent).toBe(recapCopy.menu.editSession);
    fireEvent.click(items[0] as HTMLElement);

    expect(
      await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }),
    ).toBeTruthy();
    expect(screen.getByText(historyCopy.detail.hint)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: recapCopy.doneEditing }));

    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' })).toBeNull();
  });
});

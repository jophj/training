// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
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
import { loggingCopy } from '../copy/logging';
import { render } from '../test/render';

// happy-dom has no scrolling: a wheel never fires scroll events, so a wheel is moved by keyboard
// (which scrolls through `scrollTo`) and Save reads the position it rests on.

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
    ...patch,
  };
}

function benchCard(sessionId = 'push-1'): SessionExercise {
  return {
    id: `${sessionId}-bench`,
    sessionId,
    exerciseId: BENCH.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function benchSet(
  id: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
  sessionId = 'push-1',
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-bench`,
    exerciseId: BENCH.id,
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
  await db.sessionExercises.put(benchCard());
  await db.sets.bulkPut([
    benchSet('s0', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, START + 5 * MINUTE),
    benchSet('s1', 1, { weightCentikg: 8000, reps: 8, rirHalves: 2 }, START + 10 * MINUTE),
  ]);
}

function liveRegion(): string {
  return document.querySelector('[aria-live="polite"]')?.textContent ?? '';
}

describe('History detail (HIST-02)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the label, date and time, the figures and the set rows', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(screen.getByText('Tue 1 Dec · 18:05')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Volume 1,280 kg' })).toBeTruthy();
    expect(screen.getByText(historyCopy.detail.hint)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Test Bench' })).toBeTruthy();
    expect(screen.getByText('2 sets · 1,280 kg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1' })).toBeTruthy();
  });

  it('changes only the reps of a set, keeps its timestamp and shows it at once', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Test Bench · Set 1' })).toBeTruthy();
    const reps = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps });
    expect(reps.getAttribute('aria-valuenow')).toBe('8');
    fireEvent.keyDown(reps, { key: 'ArrowUp' });
    await waitFor(() => expect(reps.scrollTop).toBeGreaterThan(0));

    fireEvent.click(within(dialog).getByRole('button', { name: historyCopy.editSet.save }));

    expect(
      await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 9, RIR 2' }),
    ).toBeTruthy();
    const stored = await db.sets.get('s0');
    expect(stored).toMatchObject({
      reps: 9,
      weightCentikg: 8000,
      rirHalves: 4,
      kind: 'normal',
      index: 0,
      loggedAt: START + 5 * MINUTE,
    });
    expect(liveRegion()).toBe('Set 1 updated.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });
});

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
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { loggingCopy } from '../copy/logging';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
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

function liveRegion(): string {
  return document.querySelector('[aria-live="polite"]')?.textContent ?? '';
}

async function openEditMode() {
  fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: recapCopy.menu.editSession }));
  expect(await screen.findByRole('button', { name: recapCopy.doneEditing })).toBeTruthy();
}

async function exercisesCount(): Promise<string> {
  const heading = await screen.findByRole('heading', { name: recapCopy.exercises.heading });
  return heading.parentElement?.textContent ?? '';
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

  it('Android Back in edit mode returns to the recap without leaving the route', async () => {
    await seedPush();
    await openRecap();
    await openEditMode();

    expect(dispatchBack({ path: '/history/push-1', canGoBack: false })).toBe('closed');

    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(window.location.hash).toBe('#/history/push-1');
    expect(liveRegion()).toBe(recapCopy.announce.recap);
  });

  it('closes a sheet opened in edit mode before Back leaves edit mode', async () => {
    await seedPush();
    await openRecap();
    await openEditMode();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();

    expect(dispatchBack({ path: '/history/push-1', canGoBack: false })).toBe('closed');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: recapCopy.doneEditing })).toBeTruthy();

    expect(dispatchBack({ path: '/history/push-1', canGoBack: false })).toBe('closed');
    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
  });

  it('the header back arrow leaves edit mode in edit mode and navigates in recap mode', async () => {
    await seedPush();
    window.history.pushState(null, '', '#/earlier-one');
    await openRecap();
    await openEditMode();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.back }));

    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(window.location.hash).toBe('#/history/push-1');

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.back }));
    await waitFor(() => expect(window.location.hash).not.toBe('#/history/push-1'));
  });

  it('moves focus and announces on every mode switch', async () => {
    await seedPush();
    await openRecap();
    expect(liveRegion()).toBe('');

    await openEditMode();
    const done = screen.getByRole('button', { name: recapCopy.doneEditing });
    await waitFor(() => expect(document.activeElement).toBe(done));
    expect(liveRegion()).toBe(recapCopy.announce.editing);

    fireEvent.click(done);
    const menu = await screen.findByRole('button', { name: historyCopy.detail.menu });
    await waitFor(() => expect(document.activeElement).toBe(menu));
    expect(liveRegion()).toBe(recapCopy.announce.recap);
  });

  it('leaves a card without sets out of the recap and shows it in edit mode', async () => {
    await seedPush();
    await db.sessionExercises.put(card(ROW, 1));
    await openRecap();

    expect(await exercisesCount()).toBe('Exercises1');
    expect(screen.getAllByRole('region', { name: 'Test Bench' })).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: 'Test Row' })).toBeNull();
    expect(screen.queryByText(sessionCopy.card.empty)).toBeNull();

    await openEditMode();

    expect(screen.getByRole('heading', { name: 'Test Row' })).toBeTruthy();
    expect(screen.getByText(sessionCopy.card.empty)).toBeTruthy();
  });

  it('shows No sets logged. instead of the Exercises section when no card has a set', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.put(card(BENCH, 0));
    await openRecap();

    expect(screen.getByText(sessionCopy.card.empty)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: recapCopy.exercises.heading })).toBeNull();
    expect(screen.getByRole('group', { name: 'Volume 0 kg' })).toBeTruthy();
  });

  it('names a card whose exercise row is missing Unknown exercise and gives it no link', async () => {
    await db.sessions.put(pushSession());
    const ghost = { id: 'test:ghost' };
    await db.sessionExercises.put(card(ghost, 0));
    await db.sets.put(
      setOf('g0', 0, { weightCentikg: 5000, reps: 5, rirHalves: 2 }, START + MINUTE, ghost.id),
    );
    await openRecap();

    const unknown = screen.getByRole('region', { name: sessionCopy.card.unknownExercise });
    expect(within(unknown).queryByRole('link')).toBeNull();
    expect(within(unknown).getByRole('group', { name: 'Set 1: 50 kg × 5, RIR 1' })).toBeTruthy();
  });

  it('lists a warm-up set with its marker and name', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.put(card(BENCH, 0));
    await db.sets.put(
      setOf(
        'w0',
        0,
        { weightCentikg: 6000, reps: 10, rirHalves: 6, kind: 'warmup' },
        START + MINUTE,
      ),
    );
    await openRecap();

    const row = screen.getByRole('group', { name: 'Set 1: 60 kg × 10, RIR 3, warm-up' });
    expect(within(row).getByText('W')).toBeTruthy();
  });

  it('shows the recap error with the Back button when the read fails', async () => {
    await seedPush();
    vi.spyOn(db.sessions, 'get').mockRejectedValue(new Error('read failed'));
    window.location.hash = '#/history/push-1';
    render(<App />);

    expect((await screen.findByRole('alert')).textContent).toBe(recapCopy.error);
    expect(screen.getByRole('button', { name: historyCopy.detail.back })).toBeTruthy();
  });

  it('shows an edit made in edit mode in the recap at once', async () => {
    await seedPush();
    await openRecap();
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const dialog = await screen.findByRole('dialog');
    const reps = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps });
    fireEvent.keyDown(reps, { key: 'ArrowUp' });
    await waitFor(() => expect(reps.scrollTop).toBeGreaterThan(0));
    fireEvent.click(within(dialog).getByRole('button', { name: historyCopy.editSet.save }));
    expect(
      await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 9, RIR 2' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: recapCopy.doneEditing }));

    expect(await screen.findByRole('group', { name: 'Set 1: 80 kg × 9, RIR 2' })).toBeTruthy();
  });
});

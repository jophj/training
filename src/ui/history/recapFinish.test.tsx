// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
import { recapAfterFinish } from '../../platform/inAppHistory';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { statsCopy } from '../copy/stats';
import { render } from '../test/render';

// Finish, then the recap of that session in its just-finished variant (06-02): footer Done, and
// Done, the back arrow and Delete all going to Train.

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

const PRESS: Exercise = {
  id: 'test:press',
  name: 'Test Press',
  nameKey: 'test press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;
const STARTED_AT = Date.now() - 50 * MINUTE;

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
      ]);
    },
  );
}

function setRow(id: string, index: number, loggedAt: number): SetEntry {
  return {
    id,
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

function liveSession(status: Session['status'], endedAt: number | null): Session {
  return {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt: STARTED_AT,
    endedAt,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

/** An active session "Push" with one card and two sets (80 kg × 8 each: Volume 1,280 kg). */
async function seedActiveSession() {
  await db.sessions.put(liveSession('active', null));
  await seedCardAndSets();
}

async function seedCardAndSets() {
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await db.sets.bulkPut([
    setRow('set0', 0, STARTED_AT + 10 * MINUTE),
    setRow('set1', 1, STARTED_AT + 20 * MINUTE),
  ]);
}

async function seedFinishedSession() {
  await db.sessions.put(liveSession('finished', STARTED_AT + 20 * MINUTE));
  await seedCardAndSets();
}

/** Every hash the app wrote, from the moment the spies are installed. */
function recordHashes(): string[] {
  const seen: string[] = [];
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = window.history[method].bind(window.history);
    vi.spyOn(window.history, method).mockImplementation((state, unused, url) => {
      original(state, unused, url);
      seen.push(window.location.hash);
    });
  }
  return seen;
}

function isTrain(): boolean {
  return ['#/', ''].includes(window.location.hash);
}

async function finishLiveSession() {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }));
}

async function openJustFinishedRecap() {
  await seedActiveSession();
  render(<App />);
  await finishLiveSession();
  await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
  expect(await screen.findByRole('group', { name: 'Volume 1,280 kg' })).toBeTruthy();
}

function doneFooter(): HTMLElement | null {
  return screen.queryByRole('button', { name: recapCopy.done, hidden: false });
}

describe('Finish → recap → Done → Train (D-12, D-13)', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '#/');
    window.location.hash = '#/';
    await clearTables();
  });

  it('opens the recap of the finished session without a Train flash, and Done lands on Train', async () => {
    await seedActiveSession();
    render(<App />);
    const hashes = recordHashes();

    await finishLiveSession();

    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect((window.history.state as Record<string, unknown> | null)?.trainingRecapFrom).toBe(
      'finish',
    );
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(await screen.findByRole('group', { name: 'Volume 1,280 kg' })).toBeTruthy();
    // The live screen's Redirect to Train never got a render of its own.
    expect(hashes).not.toContain('#/');
    expect(hashes).not.toContain('');

    fireEvent.click(screen.getByRole('button', { name: recapCopy.done }));

    await waitFor(() => expect(isTrain()).toBe(true));
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('session-finished');
  });
});

describe('Just-finished recap variant (D-13, D-14, D-15, A8)', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '#/');
    window.location.hash = '#/';
    await clearTables();
  });

  it('the header back arrow goes to Train, not to the History list', async () => {
    await openJustFinishedRecap();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.back }));

    await waitFor(() => expect(isTrain()).toBe(true));
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
  });

  it('Android Back goes to Train, after a menu is closed first', async () => {
    await openJustFinishedRecap();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.menu }));
    await screen.findByRole('menuitem', { name: recapCopy.menu.editSession });
    expect(
      dispatchBack({
        path: '/history/live',
        canGoBack: true,
        recapAfterFinish: recapAfterFinish(),
      }),
    ).toBe('closed');
    await waitFor(() => expect(screen.queryByRole('menuitem')).toBeNull());

    expect(
      dispatchBack({
        path: '/history/live',
        canGoBack: true,
        recapAfterFinish: recapAfterFinish(),
      }),
    ).toBe('replace-train');
  });

  it('Back from Exercise history returns to the just-finished recap with the Done footer', async () => {
    await openJustFinishedRecap();

    fireEvent.click(screen.getByRole('link', { name: statsCopy.e1rm.openHistory(PRESS.name) }));
    await waitFor(() =>
      expect(window.location.hash).toBe(`#/exercises/${encodeURIComponent(PRESS.id)}`),
    );
    expect(recapAfterFinish()).toBe(false);

    window.history.back();

    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect(await screen.findByRole('button', { name: recapCopy.done })).toBeTruthy();
    expect(recapAfterFinish()).toBe(true);
  });

  it('Delete session from the menu goes to Train (A8)', async () => {
    await openJustFinishedRecap();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.menu }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: historyCopy.detail.deleteSession }),
    );
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: historyCopy.dialogs.deleteSession.confirm }),
    );

    await waitFor(() => expect(isTrain()).toBe(true));
    expect(await db.sessions.count()).toBe(0);
  });

  it('Edit session hides the footer Done and Done editing brings it back', async () => {
    await openJustFinishedRecap();
    expect(doneFooter()).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.menu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: recapCopy.menu.editSession }));
    const doneEditing = await screen.findByRole('button', { name: recapCopy.doneEditing });
    // Only the header Done (named 'Done editing') is left.
    expect(screen.queryByRole('button', { name: recapCopy.done })).toBeNull();

    fireEvent.click(doneEditing);

    expect(await screen.findByRole('button', { name: recapCopy.done })).toBeTruthy();
    expect(screen.queryByRole('button', { name: recapCopy.doneEditing })).toBeNull();
  });
});

describe('History variant of the recap (D-14)', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    await seedFinishedSession();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '#/');
    window.location.hash = '#/';
    await clearTables();
  });

  it('has no footer Done and its back arrow falls back to the History list at depth 0', async () => {
    window.history.replaceState(null, '', '#/history/live');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: recapCopy.done })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.back }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
  });

  it('treats any marker other than "finish" as the History variant', async () => {
    window.history.replaceState({ trainingRecapFrom: 'other' }, '', '#/history/live');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: recapCopy.done })).toBeNull();
  });
});

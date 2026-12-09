// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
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
    durationSeconds: null,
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

/** The recap is the default; edit mode is one menu choice away (06-01, D-10). */
async function openEditMode() {
  fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: recapCopy.menu.editSession }));
  expect(await screen.findByRole('button', { name: recapCopy.doneEditing })).toBeTruthy();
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
    await openEditMode();
    expect(screen.getByText(historyCopy.detail.hint)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Test Bench' })).toBeTruthy();
    expect(screen.getByText('2 sets · 1,280 kg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1' })).toBeTruthy();
  });

  it('replaces a deep-linked detail with the history list although the tab history is long (WR-04)', async () => {
    await seedPush();
    window.history.pushState(null, '', '#/earlier-one');
    window.history.pushState(null, '', '#/earlier-two');
    expect(window.history.length).toBeGreaterThan(1);
    const back = vi.spyOn(window.history, 'back');
    window.location.hash = '#/history/push-1';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.back }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
    expect(back).not.toHaveBeenCalled();
  });

  it('changes only the reps of a set, keeps its timestamp and shows it at once', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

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

  it('closes without writing when no wheel or type changed', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: historyCopy.editSet.save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.get('s1')).toMatchObject({ reps: 8, rirHalves: 2 });
    expect(requestBackup).not.toHaveBeenCalled();
    // Only the mode switch was announced; the save announced nothing.
    expect(liveRegion()).toBe(recapCopy.announce.editing);
  });

  it('closes an open sheet on Android Back and writes nothing', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const dialog = await screen.findByRole('dialog');
    const reps = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps });
    fireEvent.keyDown(reps, { key: 'ArrowUp' });

    act(() => {
      expect(dispatchBack({ path: '/history/push-1', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.get('s0')).toMatchObject({ reps: 8 });
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('adds a set prefilled from the last set with its loggedAt and announces it', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.cardMenu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.detail.addSet }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('heading', { name: 'Test Bench · Set 3' })).toBeTruthy();
    expect(within(dialog).getByText('Prefilled from set 2.')).toBeTruthy();
    const kg = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.kg });
    expect(kg.getAttribute('aria-valuenow')).toBe('80');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add set 3' }));

    expect(
      await screen.findByRole('button', { name: 'Edit set 3: 80 kg × 8, RIR 1' }),
    ).toBeTruthy();
    const sets = await db.sets.where('sessionId').equals('push-1').sortBy('index');
    expect(sets.at(2)).toMatchObject({
      index: 2,
      reps: 8,
      rirHalves: 2,
      kind: 'normal',
      loggedAt: START + 10 * MINUTE,
    });
    expect(liveRegion()).toBe('Set 3 added.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('offers default values when the card has no sets', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.put(benchCard());
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    expect(await screen.findByText('No sets logged.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.cardMenu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.detail.addSet }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByRole('heading', { name: 'Test Bench · Set 1' })).toBeTruthy();
    expect(within(dialog).getByText(historyCopy.editSet.prefillDefault)).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Add set 1' })).toBeTruthy();
  });

  it('deletes a set after asking and renumbers the sets that follow', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete set 1' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete set 1?' })).toBeTruthy();
    expect(
      within(dialog).getByText(
        'Test Bench, set 1: 80 kg × 8, RIR 2. Later sets are renumbered. This cannot be undone.',
      ),
    ).toBeTruthy();
    expect(await db.sets.count()).toBe(2);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete set' }));

    await waitFor(async () => expect(await db.sets.count()).toBe(1));
    expect(await db.sets.get('s1')).toMatchObject({ index: 0 });
    expect(
      await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 1' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit set 2:/ })).toBeNull();
    expect(liveRegion()).toBe('Set deleted. Later sets renumbered.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('keeps the set when the delete dialog is dismissed', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete set 1' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep set' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sets.count()).toBe(2);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('asks to delete the session when the only set is deleted, then leaves for the list', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.put(benchCard());
    await db.sets.put(benchSet('s0', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, START));
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete set 1' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete session?' })).toBeTruthy();
    expect(
      within(dialog).getByText(
        'This is the only set in this session, so the whole session will be deleted. This cannot be undone.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
    expect(await db.sessions.get('push-1')).toBeUndefined();
    expect(await db.sets.count()).toBe(0);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('deletes the whole session from the menu, counting every set, and leaves for the list', async () => {
    await seedPush();
    await db.sets.put(
      benchSet('w0', 2, { weightCentikg: 4000, reps: 12, rirHalves: 6, kind: 'warmup' }, START),
    );
    window.location.hash = '#/history/push-1';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: historyCopy.detail.deleteSession }),
    );

    const dialog = await screen.findByRole('alertdialog');
    expect(
      within(dialog).getByText(
        'This session and its 3 sets will be deleted. This cannot be undone.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
    expect(await db.sessions.get('push-1')).toBeUndefined();
    expect(await db.sessionExercises.count()).toBe(0);
    expect(await db.sets.count()).toBe(0);
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('keeps the set dialog open and says so when a set delete fails', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete set 1' }));
    const dialog = await screen.findByRole('alertdialog');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sets, 'delete').mockRejectedValue(new Error('disk full'));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete set' }));

    expect(await within(dialog).findByText('Set not deleted. Try again.')).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(await db.sets.count()).toBe(2);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('keeps the session dialog open and says so when a session delete fails', async () => {
    await seedPush();
    window.location.hash = '#/history/push-1';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: historyCopy.detail.deleteSession }),
    );
    const dialog = await screen.findByRole('alertdialog');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sessions, 'delete').mockRejectedValue(new Error('disk full'));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));

    expect(await within(dialog).findByText('Session not deleted. Try again.')).toBeTruthy();
    expect(window.location.hash).toBe('#/history/push-1');
    expect(await db.sessions.get('push-1')).toBeDefined();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('shows where the session came from only while that workout exists', async () => {
    await db.templates.put({
      id: 'tpl-push',
      name: 'Push day',
      label: 'Push',
      labelKey: 'push',
      slots: [{ slotId: 'slot-1', exerciseId: BENCH.id }],
      createdAt: 1,
      updatedAt: 1,
    });
    await db.sessions.put(pushSession({ sourceTemplateId: 'tpl-push' }));
    await db.sessionExercises.put(benchCard());
    await db.sets.put(benchSet('s0', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, START));
    window.location.hash = '#/history/push-1';
    render(<App />);

    expect(await screen.findByText('From Push day')).toBeTruthy();

    await db.templates.delete('tpl-push');

    await waitFor(() => expect(screen.queryByText('From Push day')).toBeNull());
    expect(screen.getByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
  });

  it('sends the active session id to the live screen', async () => {
    await db.sessions.put(pushSession({ id: 'live', status: 'active', endedAt: null }));
    await db.sessionExercises.put(benchCard('live'));
    window.location.hash = '#/history/live';
    render(<App />);

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
  });

  it('says the session no longer exists for an unknown id and returns to the list', async () => {
    window.location.hash = '#/history/unknown';
    render(<App />);

    expect(await screen.findByText(historyCopy.detail.missing)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: historyCopy.detail.backToHistory }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
  });

  it('shows the load error when the read fails', async () => {
    await seedPush();
    vi.spyOn(db.sessions, 'get').mockRejectedValue(new Error('read failed'));
    window.location.hash = '#/history/push-1';
    render(<App />);

    expect(await screen.findByText(recapCopy.error)).toBeTruthy();
  });
});

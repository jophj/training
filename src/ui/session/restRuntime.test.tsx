// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import type { RestTimerRow } from '../../domain/session/restTimer';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

const clearLegacyRestAlert = vi.hoisted(() => vi.fn());
const notification = vi.hoisted(() => ({
  supported: false,
  update: vi.fn(async () => {}),
  addListener: vi.fn<
    (
      event: 'openWorkout',
      listener: (event: { sessionId: string }) => void,
    ) => Promise<{
      remove: () => Promise<void>;
    }>
  >(async () => ({ remove: async () => {} })),
}));

vi.mock('../../platform/restAlerts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/restAlerts')>()),
  clearLegacyRestAlert,
}));
vi.mock('../../platform/workoutNotification', () => ({
  supportsWorkoutNotification: () => notification.supported,
  workoutNotification: notification,
}));

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(),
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

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.delete('restTimer'),
        db.settings.clear(),
      ]);
    },
  );
}

/** An active session "Push" with one logged set and a rest timer row for `sessionId`. */
async function seedRunningRest(sessionId = 'live'): Promise<RestTimerRow> {
  const loggedAt = Date.now() - 1000;
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: loggedAt - 600_000,
    endedAt: null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  const set: SetEntry = {
    id: 'set0',
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index: 0,
    kind: 'normal',
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    loggedAt,
  };
  await db.sets.put(set);
  const row: RestTimerRow = { sessionId, setId: 'set0', startedAt: loggedAt };
  await db.meta.put({ key: 'restTimer', value: row });
  return row;
}

async function restRow() {
  return (await db.meta.get('restTimer'))?.value;
}

async function settled() {
  // The runtime's mount effects have run.
  await waitFor(() => expect(clearLegacyRestAlert).toHaveBeenCalled());
}

beforeEach(async () => {
  notification.supported = false;
  notification.update.mockClear();
  notification.addListener.mockClear();
  clearLegacyRestAlert.mockReset();
  clearLegacyRestAlert.mockResolvedValue(undefined);
  window.location.hash = '#/session';
  await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  await db.exercises.put(PRESS);
});

describe('workout notification', () => {
  it('updates both start times and clears the notification when the session ends', async () => {
    notification.supported = true;
    const row = await seedRunningRest('previous-session');
    render(<App />);

    await waitFor(() =>
      expect(notification.update).toHaveBeenLastCalledWith({
        sessionId: 'live',
        label: 'Push',
        startedAt: row.startedAt - 600_000,
        restStartedAt: undefined,
      }),
    );
    await waitFor(async () => expect(await restRow()).toBeUndefined());
    const startedAt = Date.now();
    await db.meta.put({ key: 'restTimer', value: { ...row, sessionId: 'live', startedAt } });
    await waitFor(() =>
      expect(notification.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ sessionId: 'live', restStartedAt: startedAt }),
      ),
    );

    await db.sessions.update('live', { status: 'finished', endedAt: Date.now() });
    await waitFor(() => expect(notification.update).toHaveBeenLastCalledWith({ sessionId: null }));
  });

  it('opens the matching active session on tap from another screen', async () => {
    notification.supported = true;
    await seedRunningRest();
    render(<App />);
    await waitFor(() => expect(notification.addListener).toHaveBeenCalled());
    const listener = notification.addListener.mock.lastCall?.[1];
    expect(listener).toBeDefined();
    window.location.hash = '#/settings';
    await waitFor(() => expect(window.location.hash).toBe('#/settings'));
    listener?.({ sessionId: 'live' });
    await waitFor(() => expect(window.location.hash).toBe('#/session'));
  });

  it('stays dormant on the web', async () => {
    await seedRunningRest();
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Push' })).toBeTruthy();
    expect(notification.update).not.toHaveBeenCalled();
    expect(notification.addListener).not.toHaveBeenCalled();
  });
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = '#/';
  await clearTables();
});

describe('rest runtime: reconcile (LOG-05)', () => {
  it('keeps the timer row of the active session at start', async () => {
    const row = await seedRunningRest();
    render(<App />);
    await settled();

    expect(await restRow()).toEqual(row);
  });

  it('deletes the timer row of another session at start', async () => {
    await seedRunningRest('other');
    render(<App />);

    await waitFor(async () => expect(await restRow()).toBeUndefined());
  });

  it('deletes an orphaned row once the active session changes', async () => {
    await seedRunningRest();
    render(<App />);
    await settled();

    // Finishing outside the header (the stale dialog) leaves the row behind.
    await db.sessions.update('live', { status: 'finished', endedAt: Date.now() });

    await waitFor(async () => expect(await restRow()).toBeUndefined());
  });
});

describe('rest runtime: legacy alert cleanup', () => {
  it('clears the 0.3.0 rest alert once at start and not again when the session changes', async () => {
    await seedRunningRest();
    render(<App />);
    await settled();
    expect(clearLegacyRestAlert).toHaveBeenCalledTimes(1);

    await db.sessions.update('live', { status: 'finished', endedAt: Date.now() });
    await waitFor(async () => expect(await restRow()).toBeUndefined());

    expect(clearLegacyRestAlert).toHaveBeenCalledTimes(1);
  });
});

describe('rest runtime: Finish and Discard', () => {
  it('Finish session deletes the timer row', async () => {
    await seedRunningRest();
    render(<App />);
    await settled();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect((await db.sessions.get('live'))?.status).toBe('finished');
  });

  it('Discard from the session menu deletes the timer row', async () => {
    await seedRunningRest();
    render(<App />);
    await settled();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: sessionCopy.header.discard }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.discard.confirm }),
    );

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect(await db.sessions.get('live')).toBeUndefined();
  });

  it('a failed Finish leaves the timer row alone', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const row = await seedRunningRest();
    render(<App />);
    await settled();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('boom'));
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    expect(await within(dialog).findByText(sessionCopy.dialogs.failed)).toBeTruthy();
    expect(await restRow()).toEqual(row);
  });
});

// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import type { RestTimerRow } from '../../domain/session/restTimer';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

const alerts = vi.hoisted(() => ({
  status: vi.fn(),
  requestPermission: vi.fn(),
  openExactAlarmSettings: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  onTap: vi.fn(),
}));

vi.mock('../../platform/restAlerts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/restAlerts')>()),
  restAlerts: alerts,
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

let tapHandler: (() => void) | null = null;
const removeTap = vi.fn();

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
  // The runtime's first status read has run, so its effects have been mounted.
  await waitFor(() => expect(alerts.status).toHaveBeenCalled());
}

beforeEach(async () => {
  tapHandler = null;
  removeTap.mockClear();
  for (const fake of Object.values(alerts)) fake.mockReset();
  alerts.status.mockResolvedValue({ display: 'granted', exact: 'granted' });
  alerts.requestPermission.mockResolvedValue('granted');
  alerts.openExactAlarmSettings.mockResolvedValue(undefined);
  alerts.schedule.mockResolvedValue('native');
  alerts.cancel.mockResolvedValue(undefined);
  alerts.onTap.mockImplementation(async (handler: () => void) => {
    tapHandler = handler;
    return removeTap;
  });
  window.location.hash = '#/session';
  await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  await db.exercises.put(PRESS);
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

describe('rest runtime: Finish, Discard and the tap', () => {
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

  it('a tap on the notification opens the live session', async () => {
    window.location.hash = '#/';
    render(<App />);
    await waitFor(() => expect(tapHandler).not.toBeNull());

    act(() => {
      tapHandler?.();
    });

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
  });

  it('stops listening for taps when the app unmounts', async () => {
    window.location.hash = '#/';
    const view = render(<App />);
    await waitFor(() => expect(tapHandler).not.toBeNull());

    view.unmount();

    await waitFor(() => expect(removeTap).toHaveBeenCalledTimes(1));
  });
});

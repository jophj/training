// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import type { RestTimerRow } from '../../domain/session/restTimer';
import { hapticRestEnd } from '../../platform/haptics';
import { App } from '../App';
import { restCopy } from '../copy/rest';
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

vi.mock('../../platform/haptics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/haptics')>()),
  hapticRestEnd: vi.fn(),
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

/** An active session "Push" with one logged set and a rest ending `endsInMs` from now. */
async function seedRunningRest(endsInMs: number, sessionId = 'live'): Promise<RestTimerRow> {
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
  const endsAt = Date.now() + endsInMs;
  const row: RestTimerRow = { sessionId, setId: 'set0', startedAt: endsAt - 120_000, endsAt };
  await db.meta.put({ key: 'restTimer', value: row });
  return row;
}

async function restRow() {
  return (await db.meta.get('restTimer'))?.value;
}

async function settled() {
  // The runtime's first reconcile has reached the port.
  await waitFor(() => expect(alerts.schedule).toHaveBeenCalled());
}

beforeEach(async () => {
  tapHandler = null;
  removeTap.mockClear();
  vi.mocked(hapticRestEnd).mockClear();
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

describe('rest alert runtime: reconcile (LOG-05, LOG-06)', () => {
  it('sets the alert of a running rest again at start: cancel, then schedule its end', async () => {
    const row = await seedRunningRest(60_000);
    render(<App />);
    await settled();

    expect(alerts.schedule).toHaveBeenCalledWith(
      row.endsAt,
      restCopy.notification.title,
      'Test Press · 2:00 rest',
    );
    expect(alerts.cancel.mock.invocationCallOrder[0]).toBeLessThan(
      alerts.schedule.mock.invocationCallOrder[0] as number,
    );
    expect(alerts.status).toHaveBeenCalled();
  });

  it('deletes the timer row of another session at start and cancels its alert', async () => {
    await seedRunningRest(60_000, 'other');
    render(<App />);

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect(alerts.cancel).toHaveBeenCalled();
    expect(alerts.schedule).not.toHaveBeenCalled();
  });

  it('sets the alert again when the app resumes', async () => {
    const row = await seedRunningRest(60_000);
    render(<App />);
    await settled();
    alerts.schedule.mockClear();
    alerts.status.mockClear();

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(alerts.schedule).toHaveBeenCalledTimes(1));
    expect(alerts.schedule.mock.calls[0]?.[0]).toBe(row.endsAt);
    expect(alerts.status).toHaveBeenCalled();
  });

  it('deletes an orphaned row and cancels the alert once the active session changes', async () => {
    await seedRunningRest(60_000);
    render(<App />);
    await settled();
    alerts.cancel.mockClear();

    // Finishing outside the header (the stale dialog) leaves the row behind.
    await db.sessions.update('live', { status: 'finished', endedAt: Date.now() });

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect(alerts.cancel).toHaveBeenCalled();
  });
});

describe('rest alert runtime: Finish, Discard and the tap', () => {
  it('Finish session deletes the timer row and cancels the alert', async () => {
    await seedRunningRest(60_000);
    render(<App />);
    await settled();
    alerts.cancel.mockClear();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect((await db.sessions.get('live'))?.status).toBe('finished');
    expect(alerts.cancel).toHaveBeenCalled();
  });

  it('Discard from the session menu deletes the timer row and cancels the alert', async () => {
    await seedRunningRest(60_000);
    render(<App />);
    await settled();
    alerts.cancel.mockClear();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: sessionCopy.header.discard }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.discard.confirm }),
    );

    await waitFor(async () => expect(await restRow()).toBeUndefined());
    expect(await db.sessions.get('live')).toBeUndefined();
    expect(alerts.cancel).toHaveBeenCalled();
  });

  it('a failed Finish leaves the timer row and the alert alone', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const row = await seedRunningRest(60_000);
    render(<App />);
    await settled();
    alerts.cancel.mockClear();

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('boom'));
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    expect(await within(dialog).findByText(sessionCopy.dialogs.failed)).toBeTruthy();
    expect(await restRow()).toEqual(row);
    expect(alerts.cancel).not.toHaveBeenCalled();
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

describe('rest end vibration with a native alert (LOG-06)', () => {
  it('does not vibrate in the app when a native alert is pending', async () => {
    alerts.schedule.mockResolvedValue('native');
    await seedRunningRest(1_500);
    render(<App />);

    const region = await screen.findByRole('region', { name: restCopy.region });
    await waitFor(() => expect(within(region).getByText(restCopy.overLabel)).toBeTruthy(), {
      timeout: 5000,
    });
    expect(vi.mocked(hapticRestEnd).mock.calls.length).toBe(0);
  });

  it('vibrates once in the app when no native alert is pending', async () => {
    alerts.schedule.mockResolvedValue('none');
    await seedRunningRest(1_500);
    render(<App />);

    await waitFor(() => expect(hapticRestEnd).toHaveBeenCalledTimes(1), { timeout: 5000 });
  });
});

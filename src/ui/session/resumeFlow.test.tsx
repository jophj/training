// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { localDaysBetween } from '../../domain/time';
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { recapCopy } from '../copy/recap';
import { relativeDay } from '../copy/relative';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';
import { resetResumeGateForTests } from './ResumeGate';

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
const HOUR = 60 * MINUTE;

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

/**
 * An active session "Push" started `startedAgo` ms ago with one card and a set logged at each of
 * `setsAgo` (ms before now), so the tests state their times relative to the clock.
 */
async function seedActiveSession(startedAgo: number, setsAgo: readonly number[]) {
  const now = Date.now();
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: now - startedAgo,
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
  await db.sets.bulkPut(setsAgo.map((ago, index) => setRow(`set${index}`, index, now - ago)));
}

beforeEach(async () => {
  requestBackup.mockClear();
  resetResumeGateForTests();
  window.location.hash = '#/';
  await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  await db.exercises.put(PRESS);
});

afterEach(async () => {
  cleanup();
  window.location.hash = '#/';
  await clearTables();
});

describe('Resume on open (SESS-10)', () => {
  it('routes an active session last used 2 h ago to /session and shows its sets', async () => {
    await seedActiveSession(3 * HOUR, [2 * HOUR + 10 * MINUTE, 2 * HOUR]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
    expect(screen.getByText(sessionCopy.header.meta(180, 2))).toBeTruthy();
    expect(screen.getByText(PRESS.name)).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('does not redirect again when the user goes back to Train in the same load', async () => {
    await seedActiveSession(3 * HOUR, [2 * HOUR]);
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/session'));

    window.location.hash = '#/';
    await screen.findByRole('heading', { name: 'Train', level: 1 });
    // Give a second redirect every chance to happen.
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(window.location.hash).toBe('#/');
    expect(screen.queryByRole('heading', { name: 'Push', level: 1 })).toBeNull();
    expect((await db.sessions.get('live'))?.status).toBe('active');
  });

  it('stays where it is when the app is already on /session', async () => {
    window.location.hash = '#/session';
    await seedActiveSession(HOUR, [30 * MINUTE]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
  });

  it('does not redirect and shows no dialog when there is no active session', async () => {
    render(<App />);

    await screen.findByRole('heading', { name: 'Train', level: 1 });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(window.location.hash).toBe('#/');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

const STALE_STARTED = 8 * HOUR;
const STALE_LAST_SET = 7 * HOUR;

async function openStaleDialog(
  setsAgo: readonly number[] = [STALE_LAST_SET + 10 * MINUTE, STALE_LAST_SET],
) {
  await seedActiveSession(STALE_STARTED, setsAgo);
  render(<App />);
  return screen.findByRole('dialog', { name: sessionCopy.dialogs.stale.title });
}

describe('Stale session guard (SESS-12)', () => {
  it('stays on Train and asks, with the label and the relative time of the last activity', async () => {
    const lastAt = Date.now() - STALE_LAST_SET;
    const dialog = await openStaleDialog();

    expect(within(dialog).getByText(sessionCopy.dialogs.stale.title)).toBeTruthy();
    expect(
      within(dialog).getByText(
        sessionCopy.dialogs.stale.body('Push', relativeDay(localDaysBetween(lastAt, Date.now()))),
      ),
    ).toBeTruthy();
    expect(window.location.hash).toBe('#/');
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('Resume session goes to /session and closes the dialog', async () => {
    const dialog = await openStaleDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.resume }));

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
    expect(screen.queryByRole('dialog', { name: sessionCopy.dialogs.stale.title })).toBeNull();
    expect((await db.sessions.get('live'))?.status).toBe('active');
  });

  it('Finish at last set ends the session at its latest set, requests the backup once and opens its recap', async () => {
    const lastAt = Date.now() - STALE_LAST_SET;
    // The later set has the lower index: the end is the latest loggedAt, not the last index.
    const dialog = await openStaleDialog([STALE_LAST_SET, STALE_LAST_SET + 30 * MINUTE]);
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.finishAtLastSet }),
    );

    await waitFor(async () => expect((await db.sessions.get('live'))?.status).toBe('finished'));
    const saved = await db.sessions.get('live');
    expect(Math.abs((saved?.endedAt ?? 0) - lastAt)).toBeLessThan(5_000);
    expect(await db.sets.count()).toBe(2);
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('session-finished');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: sessionCopy.dialogs.stale.title })).toBeNull(),
    );
    // The same just-finished recap the Finish sheet opens (D-12): marker, footer Done, Done to Train.
    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect((window.history.state as Record<string, unknown> | null)?.trainingRecapFrom).toBe(
      'finish',
    );
    fireEvent.click(await screen.findByRole('button', { name: recapCopy.done }));
    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
  });

  it('Discard session asks first and deleting needs the confirmation', async () => {
    const dialog = await openStaleDialog();
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.discard }),
    );

    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText(sessionCopy.dialogs.discard.title)).toBeTruthy();
    expect(within(confirm).getByText(sessionCopy.dialogs.discard.body(2))).toBeTruthy();
    // Opening the confirmation deletes nothing.
    expect(await db.sessions.count()).toBe(1);

    fireEvent.click(
      within(confirm).getByRole('button', { name: sessionCopy.dialogs.discard.confirm }),
    );

    await waitFor(async () => expect(await db.sessions.count()).toBe(0));
    expect(await db.sessionExercises.count()).toBe(0);
    expect(await db.sets.count()).toBe(0);
    expect(requestBackup).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.hash).toBe('#/');
  });

  it('cancelling the discard confirmation leaves the session active', async () => {
    const dialog = await openStaleDialog();
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.discard }),
    );

    const confirm = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(confirm).getByRole('button', { name: sessionCopy.dialogs.discard.keep }),
    );

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sessions.count()).toBe(1);
    expect(await db.sets.count()).toBe(2);
    expect((await db.sessions.get('live'))?.status).toBe('active');
  });

  it('Back closes the dialog and the session stays active', async () => {
    await openStaleDialog();
    // The dialog is in the DOM one commit before its Back handler is registered (passive effect).
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('closed');

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: sessionCopy.dialogs.stale.title })).toBeNull(),
    );
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect((await db.sessions.get('live'))?.endedAt).toBeNull();
    expect(await db.sets.count()).toBe(2);
    expect(window.location.hash).toBe('#/');
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('omits Finish at last set when the stale session has no sets', async () => {
    const dialog = await openStaleDialog([]);

    expect(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.resume }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.stale.discard }),
    ).toBeTruthy();
    expect(
      within(dialog).queryByRole('button', { name: sessionCopy.dialogs.stale.finishAtLastSet }),
    ).toBeNull();
  });

  it('moves from /session to Train before showing the dialog', async () => {
    window.location.hash = '#/session';
    await openStaleDialog();

    expect(window.location.hash).toBe('#/');
    expect((await db.sessions.get('live'))?.status).toBe('active');
  });
});

describe('Train Active session card', () => {
  it('shows the label, set count and minutes with a Resume session button and no Improvise block', async () => {
    await seedActiveSession(3 * HOUR, [2 * HOUR + 10 * MINUTE, 2 * HOUR]);
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    window.location.hash = '#/';

    expect(await screen.findByText(sessionCopy.train.activeHeading)).toBeTruthy();
    expect(screen.getByText(sessionCopy.train.activeMeta('Push', 2, 180))).toBeTruthy();
    expect(screen.getByRole('button', { name: sessionCopy.train.resume })).toBeTruthy();
    expect(screen.queryByRole('button', { name: sessionCopy.train.improviseName })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: sessionCopy.train.resume }));
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
  });

  it('shows the Improvise block and no card when there is no active session', async () => {
    render(<App />);

    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
    expect(screen.queryByText(sessionCopy.train.activeHeading)).toBeNull();
    expect(screen.queryByRole('button', { name: sessionCopy.train.resume })).toBeNull();
  });
});

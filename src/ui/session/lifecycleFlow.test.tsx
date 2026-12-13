// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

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

/** An active session "Push" with one card and `setTimes.length` sets logged at those times. */
async function seedActiveSession(setTimes: readonly number[]) {
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: STARTED_AT,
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
  await db.sets.bulkPut(setTimes.map((time, index) => setRow(`set${index}`, index, time)));
}

describe('Finish session (SESS-12)', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the label, minutes since start and the set count in the header', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE, STARTED_AT + 20 * MINUTE]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(screen.getByText(sessionCopy.header.meta(50, 2))).toBeTruthy();
    expect(await screen.findByText(sessionCopy.header.hardSets(2))).toBeTruthy();
    await db.sets.update('set0', { kind: 'warmup' });
    expect(await screen.findByText(sessionCopy.header.hardSets(1))).toBeTruthy();
    expect(screen.getByRole('button', { name: sessionCopy.header.finish })).toBeTruthy();
  });

  it('finishes at the last set after one confirmation, lands on the recap and requests the backup', async () => {
    // The later set has the lower index: the end is the latest loggedAt, not the last index.
    const later = STARTED_AT + 30 * MINUTE;
    await seedActiveSession([later, STARTED_AT + 12 * MINUTE]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(sessionCopy.dialogs.finish.title)).toBeTruthy();
    expect(within(dialog).getByText(sessionCopy.dialogs.finish.body(2, 30))).toBeTruthy();
    // Nothing is written until the confirmation.
    expect((await db.sessions.get('live'))?.status).toBe('active');

    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(await screen.findByRole('button', { name: recapCopy.done })).toBeTruthy();
    const saved = await db.sessions.get('live');
    expect(saved?.status).toBe('finished');
    expect(saved?.endedAt).toBe(later);
    expect(await db.sets.count()).toBe(2);
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('session-finished');
  });

  it('changes nothing when Keep logging is chosen', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: sessionCopy.dialogs.finish.keep }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const session = await db.sessions.get('live');
    expect(session?.status).toBe('active');
    expect(session?.endedAt).toBeNull();
    expect(window.location.hash).toBe('#/session');
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

describe('Finish with zero sets', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('asks to discard, and confirming deletes the session and its cards instead of saving it', async () => {
    await seedActiveSession([]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(sessionCopy.dialogs.finishEmpty.title)).toBeTruthy();
    expect(within(dialog).getByText(sessionCopy.dialogs.finishEmpty.body)).toBeTruthy();
    expect(await db.sessions.count()).toBe(1);

    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finishEmpty.confirm }),
    );

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect(await db.sessions.count()).toBe(0);
    expect(await db.sessionExercises.count()).toBe(0);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('keeps the session when Keep logging is chosen', async () => {
    await seedActiveSession([]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.finishEmpty.keep }),
    );

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect(await db.sessionExercises.count()).toBe(1);
  });
});

describe('Discard session from the menu', () => {
  beforeEach(async () => {
    requestBackup.mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  async function openDiscardDialog() {
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    fireEvent.click(await screen.findByRole('menuitem', { name: sessionCopy.header.discard }));
    return screen.findByRole('alertdialog');
  }

  it('deletes sets, cards and the session after one confirmation and returns to Train', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE, STARTED_AT + 20 * MINUTE]);
    render(<App />);

    const dialog = await openDiscardDialog();
    expect(within(dialog).getByText(sessionCopy.dialogs.discard.title)).toBeTruthy();
    expect(within(dialog).getByText(sessionCopy.dialogs.discard.body(2))).toBeTruthy();
    // Opening the dialog deletes nothing.
    expect(await db.sets.count()).toBe(2);

    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.discard.confirm }),
    );

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
    expect(await db.sessions.count()).toBe(0);
    expect(await db.sessionExercises.count()).toBe(0);
    expect(await db.sets.count()).toBe(0);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('changes nothing when Keep session is chosen', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE]);
    render(<App />);

    const dialog = await openDiscardDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: sessionCopy.dialogs.discard.keep }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sessions.count()).toBe(1);
    expect(await db.sets.count()).toBe(1);
    expect(window.location.hash).toBe('#/session');
  });

  it('closes the dialog on Back with no change, then the next Back minimises', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE]);
    render(<App />);

    await openDiscardDialog();
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sessions.count()).toBe(1);
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('minimize');
  });

  it('closes the menu on Back without opening a dialog', async () => {
    await seedActiveSession([STARTED_AT + 10 * MINUTE]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    await screen.findByRole('menuitem', { name: sessionCopy.header.discard });
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');

    await waitFor(() => expect(screen.queryByRole('menuitem')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await db.sessions.count()).toBe(1);
  });
});

describe('ConfirmDialog primary button', () => {
  afterEach(() => {
    cleanup();
  });

  it('runs once for a double tap while the first call is pending', async () => {
    let release: () => void = () => {};
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    render(
      <ConfirmDialog
        open
        title="Title"
        body="Body"
        cancelLabel="Cancel it"
        confirmLabel="Confirm it"
        tone="danger"
        onConfirm={onConfirm}
        onCancel={() => {}}
      />,
    );

    const button = await screen.findByRole('button', { name: 'Confirm it' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    release();
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  });
});

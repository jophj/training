// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { finishSession } from '../../app/commands/finishSession';
import { logSet } from '../../app/commands/logSet';
import { startSession } from '../../app/commands/startSession';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { formatVolumeKg } from '../copy/volume';
import { render } from '../test/render';

// happy-dom has no scrolling: a wheel never fires scroll events, so a wheel is moved by keyboard
// (which scrolls through `scrollTo`) and Save reads the position it rests on.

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

type Values = readonly [weightCentikg: number, reps: number, rirHalves: number];

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.delete('restTimer'),
      ]);
    },
  );
}

/** Starts a Push session at `startedAt` and logs `sets` on its Test Press card. Seeds only through commands. */
async function seedSession(prefix: string, startedAt: number, sets: readonly Values[]) {
  const started = await startSession(db, { label: 'Push', exerciseId: PRESS.id }, () => startedAt);
  if (started.kind !== 'started') throw new Error('session did not start');
  const card = await db.sessionExercises.where('sessionId').equals(started.sessionId).first();
  if (!card) throw new Error('card missing');
  for (const [position, [weightCentikg, reps, rirHalves]] of sets.entries()) {
    await logSet(
      db,
      {
        id: `${prefix}-${position}`,
        sessionId: started.sessionId,
        sessionExerciseId: card.id,
        weightCentikg,
        reps,
        rirHalves,
        kind: 'normal',
      },
      () => startedAt + (position + 1) * MINUTE,
    );
  }
  return started.sessionId;
}

async function seedFinished(sets: readonly Values[]) {
  const id = await seedSession('past', Date.now() - 5 * HOUR, sets);
  await finishSession(db, id);
  return id;
}

async function seedLive(sets: readonly Values[]) {
  return seedSession('live', Date.now() - 20 * MINUTE, sets);
}

function liveTexts(): string[] {
  return [...document.querySelectorAll('[aria-live="polite"]')].map((el) => el.textContent ?? '');
}

function volumeRegionText(): string {
  return screen.getByRole('region', { name: 'Session volume' }).textContent ?? '';
}

/** Moves the reps wheel of `dialog` up by one and waits until it has scrolled. */
async function repsUp(dialog: HTMLElement) {
  const reps = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps });
  fireEvent.keyDown(reps, { key: 'ArrowUp' });
  await waitFor(() => expect(reps.scrollTop).toBeGreaterThan(0));
}

const EIGHTY_EIGHT_TWO: Values = [8000, 8, 4];
const EIGHTY_EIGHT_ONE: Values = [8000, 8, 2];

describe('Edit a logged set from the session screen', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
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

  it('changes the reps of a set and shows the new figures at once', async () => {
    await seedFinished([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    await seedLive([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_ONE]);
    const before = await db.sets.get('live-1');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Test Press · Set 2' })).toBeTruthy();
    const reps = within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps });
    expect(reps.getAttribute('aria-valuenow')).toBe('8');
    await repsUp(dialog);
    fireEvent.click(within(dialog).getByRole('button', { name: historyCopy.editSet.save }));

    expect(
      await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 9, RIR 1' }),
    ).toBeTruthy();
    expect(await db.sets.get('live-1')).toEqual({ ...before, reps: 9 });
    await waitFor(() => expect(volumeRegionText()).toContain(formatVolumeKg(1360)));
    // The card's comparison with last time shows the bare current figure.
    await waitFor(() =>
      expect(screen.getAllByText(formatVolumeKg(1360)).length).toBeGreaterThan(0),
    );
    expect(liveTexts()).toContain('Set 2 updated.');
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('changes the set type, marks the row and drops the volume', async () => {
    await seedFinished([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    await seedLive([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_ONE]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1' }));
    const dialog = await screen.findByRole('dialog');
    const warmup = within(dialog).getByRole('radio', { name: loggingCopy.kinds.warmup });
    act(() => warmup.click());
    await waitFor(() =>
      expect(warmup.closest('[data-part="item"]')?.getAttribute('data-state')).toBe('checked'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: historyCopy.editSet.save }));

    expect(
      await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 1, warm-up' }),
    ).toBeTruthy();
    expect(await db.sets.get('live-1')).toMatchObject({ kind: 'warmup' });
    expect(screen.getByText('W')).toBeTruthy();
    await waitFor(() => expect(volumeRegionText()).toContain(formatVolumeKg(640)));
  });

  it('opens the next Log set on the edited values', async () => {
    await seedLive([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 2' }));
    const editDialog = await screen.findByRole('dialog');
    await repsUp(editDialog);
    fireEvent.click(within(editDialog).getByRole('button', { name: historyCopy.editSet.save }));
    await screen.findByRole('button', { name: 'Edit set 2: 80 kg × 9, RIR 2' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: sessionCopy.card.logSet(3) }));
    const logDialog = await screen.findByRole('dialog');

    expect(
      await within(logDialog).findByText(loggingCopy.sheet.prefillPrevious('80', 9, '2')),
    ).toBeTruthy();
    expect(
      within(logDialog)
        .getByRole('spinbutton', { name: loggingCopy.wheelNames.reps })
        .getAttribute('aria-valuenow'),
    ).toBe('9');
  });

  it('makes only logged rows buttons', async () => {
    await seedFinished([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    await seedLive([EIGHTY_EIGHT_TWO]);
    render(<App />);

    await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' });
    expect(screen.getAllByRole('button', { name: /^Edit set/ })).toHaveLength(1);
    for (const name of ['Set 2, not logged', 'Set 3, not logged']) {
      expect((await screen.findByText(name)).closest('button')).toBeNull();
    }
  });

  it('closes on Android Back, writes nothing and stays on the session screen', async () => {
    await seedLive([EIGHTY_EIGHT_TWO]);
    const before = await db.sets.get('live-0');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.keyDown(
      within(dialog).getByRole('spinbutton', { name: loggingCopy.wheelNames.reps }),
      {
        key: 'ArrowUp',
      },
    );

    act(() => {
      expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.get('live-0')).toEqual(before);
    expect(window.location.hash).toBe('#/session');
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

describe('Delete a logged set from the session screen', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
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

  /** Opens the sheet of the set named `edit`, then its delete dialog. */
  async function openDeleteDialog(edit: string, deleteName: string) {
    fireEvent.click(await screen.findByRole('button', { name: edit }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: deleteName }));
    return screen.findByRole('alertdialog');
  }

  it('deletes a middle set after asking, renumbers the card and keeps the session active', async () => {
    const live = await seedLive([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    render(<App />);

    const dialog = await openDeleteDialog('Edit set 2: 80 kg × 8, RIR 2', 'Delete set 2');
    expect(within(dialog).getByRole('heading', { name: 'Delete set 2?' })).toBeTruthy();
    expect(
      within(dialog).getByText(historyCopy.dialogs.deleteSet.body('Test Press', 2, '80', 8, '2')),
    ).toBeTruthy();
    expect(await db.sets.count()).toBe(3);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete set' }));

    await waitFor(async () => expect(await db.sets.count()).toBe(2));
    expect(await db.sets.get('live-2')).toMatchObject({ index: 1 });
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^Edit set/ })).toHaveLength(2),
    );
    expect(screen.getByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Edit set 2: 80 kg × 8, RIR 2' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: sessionCopy.card.logSet(3) })).toBeTruthy();
    expect(await db.sessions.get(live)).toMatchObject({ status: 'active' });
    await waitFor(() => expect(liveTexts()).toContain(historyCopy.detail.announce.deleted));
    await waitFor(() => expect(volumeRegionText()).toContain(formatVolumeKg(1280)));
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('keeps the session and the card when the only set is deleted', async () => {
    const live = await seedLive([EIGHTY_EIGHT_TWO]);
    render(<App />);

    const dialog = await openDeleteDialog('Edit set 1: 80 kg × 8, RIR 2', 'Delete set 1');
    expect(within(dialog).getByRole('heading', { name: 'Delete set 1?' })).toBeTruthy();
    expect(
      within(dialog).queryByRole('heading', { name: historyCopy.dialogs.deleteOnlySet.title }),
    ).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete set' }));

    await waitFor(async () => expect(await db.sets.count()).toBe(0));
    expect(await screen.findByText(sessionCopy.card.empty)).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
    expect(screen.getByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.getByRole('button', { name: sessionCopy.card.logSet(1) })).toBeTruthy();
    expect(await db.sessions.get(live)).toMatchObject({ status: 'active' });
    expect(await db.sessionExercises.where('sessionId').equals(live).count()).toBe(1);
  });

  it('keeps the dialog open and says so when the delete fails', async () => {
    await seedLive([EIGHTY_EIGHT_TWO, EIGHTY_EIGHT_TWO]);
    render(<App />);
    const dialog = await openDeleteDialog('Edit set 1: 80 kg × 8, RIR 2', 'Delete set 1');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sets, 'delete').mockRejectedValue(new Error('disk full'));

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete set' }));

    expect(await within(dialog).findByText(historyCopy.dialogs.deleteSet.failed)).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(await db.sets.count()).toBe(2);
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

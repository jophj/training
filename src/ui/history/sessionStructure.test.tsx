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
import { recapCopy } from '../copy/recap';
import { render } from '../test/render';

// Structure edits of a past session: rename its label, save it as a workout, change or delete an
// exercise (HIST-02, TMPL-03).

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
}));

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

const BENCH = exercise('test:bench', 'Test Bench');
const SQUAT = exercise('test:squat', 'Test Squat');
const INCLINE = exercise('test:incline', 'Test Incline');
const ROW = exercise('test:row', 'Test Row');

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 18, 5);

function session(id: string, label: string, labelKey: string, startedAt: number): Session {
  return {
    id,
    label,
    labelKey,
    status: 'finished',
    startedAt,
    endedAt: startedAt + 20 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function card(sessionId: string, exerciseId: string, name: string, order: number): SessionExercise {
  return {
    id: `${sessionId}-${name}`,
    sessionId,
    exerciseId,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function entry(
  sessionId: string,
  cardName: string,
  exerciseId: string,
  id: string,
  index: number,
  loggedAt: number,
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-${cardName}`,
    exerciseId,
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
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

function liveRegion(): string {
  return document.querySelector('[aria-live="polite"]')?.textContent ?? '';
}

/** An older 'Push' session and the target 'pull day': Bench with 2 sets, Squat with 1, Row with none. */
async function seedPull() {
  await db.sessions.bulkPut([
    session('older', 'Push', 'push', START - 24 * 60 * MINUTE),
    session('pull-1', 'pull day', 'pull day', START),
  ]);
  await db.sessionExercises.bulkPut([
    card('older', BENCH.id, 'bench', 0),
    card('pull-1', BENCH.id, 'bench', 0),
    card('pull-1', SQUAT.id, 'squat', 1),
    card('pull-1', ROW.id, 'row', 2),
  ]);
  await db.sets.bulkPut([
    entry('older', 'bench', BENCH.id, 'o0', 0, START - 24 * 60 * MINUTE),
    entry('pull-1', 'bench', BENCH.id, 'b0', 0, START + 5 * MINUTE),
    entry('pull-1', 'bench', BENCH.id, 'b1', 1, START + 8 * MINUTE),
    entry('pull-1', 'squat', SQUAT.id, 'q0', 0, START + 12 * MINUTE),
  ]);
}

async function openSessionMenu() {
  fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
}

/** The recap is the default; edit mode is one menu choice away (06-01, D-10). */
async function openEditMode() {
  fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: recapCopy.menu.editSession }));
  expect(await screen.findByRole('button', { name: recapCopy.doneEditing })).toBeTruthy();
}

describe('History detail structure edits (HIST-02, TMPL-03)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, SQUAT, INCLINE, ROW]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('renames the label, adopting the earlier casing, and the header follows', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'pull day', level: 1 })).toBeTruthy();
    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.renameLabel }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Rename label' })).toBeTruthy();
    expect(
      within(sheet).getByText('Sessions with the same label are compared for volume.'),
    ).toBeTruthy();
    const field = within(sheet).getByLabelText('Session label') as HTMLInputElement;
    expect(field.value).toBe('pull day');
    fireEvent.change(field, { target: { value: ' push ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save label' }));

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(await db.sessions.get('pull-1')).toMatchObject({ label: 'Push', labelKey: 'push' });
    expect(liveRegion()).toBe('Label changed to Push.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('shows an error for an empty label and writes nothing', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.renameLabel }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.change(within(sheet).getByLabelText('Session label'), { target: { value: '  ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save label' }));

    expect(await within(sheet).findByText('Enter a session label.')).toBeTruthy();
    expect(await db.sessions.get('pull-1')).toMatchObject({ label: 'pull day' });
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('closes without writing when the label is unchanged', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.renameLabel }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save label' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(requestBackup).not.toHaveBeenCalled();
    expect(liveRegion()).toBe('');
  });

  it('keeps the rename sheet open and says so when the write fails', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.renameLabel }));
    const sheet = await screen.findByRole('dialog');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sessions, 'update').mockRejectedValue(new Error('disk full'));
    fireEvent.change(within(sheet).getByLabelText('Session label'), { target: { value: 'Legs' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save label' }));

    expect(await within(sheet).findByText('Label not saved. Try again.')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('closes the rename sheet on Android Back and writes nothing', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.renameLabel }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.change(within(sheet).getByLabelText('Session label'), { target: { value: 'Legs' } });

    act(() => {
      expect(dispatchBack({ path: '/history/pull-1', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sessions.get('pull-1')).toMatchObject({ label: 'pull day' });
    expect(requestBackup).not.toHaveBeenCalled();
  });

  async function openSaveAs() {
    await openSessionMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.saveAsWorkout }));
    return screen.findByRole('dialog');
  }

  it('opens the save-as-workout sheet with the label as the name and the exercise count', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    const sheet = await openSaveAs();

    expect(within(sheet).getByRole('heading', { name: 'Save as workout' })).toBeTruthy();
    expect((within(sheet).getByLabelText('Name') as HTMLInputElement).value).toBe('pull day');
    expect(
      within(sheet).getByText("3 exercises in this session's order, label pull day."),
    ).toBeTruthy();
  });

  it('creates a workout from every exercise in order and opens it, Back returns to the detail', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    const sheet = await openSaveAs();
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: ' Pull A ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save workout' }));

    await waitFor(() => expect(window.location.hash).toMatch(/^#\/workouts\/.+/));
    expect(await screen.findByRole('heading', { name: 'Edit workout' })).toBeTruthy();
    const templates = await db.templates.toArray();
    expect(templates).toHaveLength(1);
    expect(templates[0]).toMatchObject({ name: 'Pull A', label: 'pull day', labelKey: 'pull day' });
    expect(templates[0]?.slots.map((slot) => slot.exerciseId)).toEqual([
      BENCH.id,
      SQUAT.id,
      ROW.id,
    ]);
    expect(window.location.hash).toBe(`#/workouts/${templates[0]?.id}`);
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('workout-change');

    window.history.back();

    await waitFor(() => expect(window.location.hash).toBe('#/history/pull-1'));
    expect(await screen.findByRole('heading', { name: 'pull day', level: 1 })).toBeTruthy();
  });

  it('asks for a name when it is emptied and writes nothing', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    const sheet = await openSaveAs();
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: '   ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save workout' }));

    expect(await within(sheet).findByText('Enter a name.')).toBeTruthy();
    expect(await db.templates.count()).toBe(0);
    expect(window.location.hash).toBe('#/history/pull-1');
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('keeps the sheet open and says so when the workout write is rejected', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);

    const sheet = await openSaveAs();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.templates, 'add').mockRejectedValue(new Error('disk full'));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save workout' }));

    expect(await within(sheet).findByText('Workout not saved. Try again.')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(window.location.hash).toBe('#/history/pull-1');
    expect(requestBackup).not.toHaveBeenCalled();
  });

  /** Opens the Exercise menu of the nth card (cards render in session order). */
  async function openCardMenu(position: number) {
    const buttons = await screen.findAllByRole('button', { name: historyCopy.detail.cardMenu });
    const button = buttons.at(position);
    if (!button) throw new Error(`No card at position ${position}`);
    fireEvent.click(button);
  }

  async function openChange(position = 0) {
    await openCardMenu(position);
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.changeExercise }));
    return screen.findByRole('dialog');
  }

  async function pickInSheet(sheet: HTMLElement, query: string, name: string) {
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: query } });
    fireEvent.click(await within(sheet).findByRole('button', { name: new RegExp(`^${name}`) }));
  }

  async function openDelete(position = 0) {
    await openCardMenu(position);
    fireEvent.click(await screen.findByRole('menuitem', { name: historyCopy.menu.deleteExercise }));
  }

  it('titles the change sheet and names the exercise and its set count', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    const sheet = await openChange();

    expect(within(sheet).getByRole('heading', { name: 'Change exercise' })).toBeTruthy();
    expect(sheet.textContent).toContain('Changing Test Bench for 2 sets in this session');
    expect(within(sheet).getByText('Test Bench', { selector: 'b' })).toBeTruthy();
  });

  it('refuses an exercise already in the session and keeps the sheet open', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    const sheet = await openChange();
    await pickInSheet(sheet, 'squat', 'Test Squat');

    expect(
      await within(sheet).findByText(
        'Test Squat is already in this session. Edit or delete its sets instead.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect((await db.sessionExercises.get('pull-1-bench'))?.exerciseId).toBe(BENCH.id);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('moves the sets to the picked exercise, closes the sheet and announces it', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    const sheet = await openChange();
    await pickInSheet(sheet, 'incline', 'Test Incline');

    expect(await screen.findByRole('heading', { name: 'Test Incline' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('heading', { name: 'Test Bench' })).toBeNull();
    expect(screen.getByText('2 sets · 1,280 kg')).toBeTruthy();
    const moved = await db.sets.where('sessionExerciseId').equals('pull-1-bench').toArray();
    expect(moved.map((set) => set.exerciseId)).toEqual([INCLINE.id, INCLINE.id]);
    expect(liveRegion()).toBe('Sets moved to Test Incline.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('keeps the change sheet open and says so when the change fails', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    const sheet = await openChange();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sessionExercises, 'update').mockRejectedValue(new Error('disk full'));
    await pickInSheet(sheet, 'incline', 'Test Incline');

    expect(
      await within(sheet).findByText('Exercise could not be changed. Try again.'),
    ).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('asks before deleting an exercise with sets and removes only that card', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    await openDelete(0);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete Test Bench?' })).toBeTruthy();
    expect(
      within(dialog).getByText(
        'Its 2 sets in this session will be deleted. This cannot be undone.',
      ),
    ).toBeTruthy();
    expect(await db.sets.where('sessionId').equals('pull-1').count()).toBe(3);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete exercise' }));

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Test Bench' })).toBeNull());
    expect(await db.sessionExercises.get('pull-1-bench')).toBeUndefined();
    expect(await db.sets.where('sessionId').equals('pull-1').count()).toBe(1);
    expect(liveRegion()).toBe('Test Bench deleted.');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('keeps the exercise when the delete dialog is dismissed', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    await openDelete(0);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep exercise' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sets.where('sessionId').equals('pull-1').count()).toBe(3);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('offers to delete the session when the card holds every set, then leaves for the list', async () => {
    await db.sessions.put(session('solo', 'Solo', 'solo', START));
    await db.sessionExercises.put(card('solo', BENCH.id, 'bench', 0));
    await db.sets.bulkPut([
      entry('solo', 'bench', BENCH.id, 'x0', 0, START + 5 * MINUTE),
      entry('solo', 'bench', BENCH.id, 'x1', 1, START + 8 * MINUTE),
    ]);
    window.location.hash = '#/history/solo';
    render(<App />);
    await openEditMode();

    await openDelete(0);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete session?' })).toBeTruthy();
    expect(
      within(dialog).getByText(
        'Test Bench has every set in this session, so the whole session will be deleted. This cannot be undone.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));

    await waitFor(() => expect(window.location.hash).toBe('#/history'));
    expect(await db.sessions.get('solo')).toBeUndefined();
    expect(await db.sets.count()).toBe(0);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('deletes an exercise with no sets at once, without a dialog', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    await openDelete(2);

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Test Row' })).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await db.sessionExercises.get('pull-1-row')).toBeUndefined();
    expect(await db.sets.where('sessionId').equals('pull-1').count()).toBe(3);
    expect(liveRegion()).toBe('Test Row deleted.');
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
  });

  it('keeps the exercise dialog open and says so when the delete fails', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    await openDelete(0);
    const dialog = await screen.findByRole('alertdialog');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sessionExercises, 'delete').mockRejectedValue(new Error('disk full'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete exercise' }));

    expect(await within(dialog).findByText('Exercise not deleted. Try again.')).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(await db.sets.where('sessionId').equals('pull-1').count()).toBe(3);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('closes the change sheet on Android Back and writes nothing', async () => {
    await seedPull();
    window.location.hash = '#/history/pull-1';
    render(<App />);
    await openEditMode();

    await openChange();
    act(() => {
      expect(dispatchBack({ path: '/history/pull-1', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await db.sessionExercises.get('pull-1-bench'))?.exerciseId).toBe(BENCH.id);
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

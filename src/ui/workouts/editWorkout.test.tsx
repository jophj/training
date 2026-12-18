// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestBackup } from '../../app/backup/scheduler';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type Template } from '../../db/schema';
import { parseWorkoutFile } from '../../domain/workoutFile/format';
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';
import { render } from '../test/render';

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

const A = exercise('test:a', 'Alpha Press');
const B = exercise('test:b', 'Bravo Row');
const C = exercise('test:c', 'Charlie Curl');
const D = exercise('test:d', 'Delta Dip');

const PUSH: Template = {
  id: 'tpl-push',
  name: 'Push',
  label: 'Push',
  labelKey: 'push',
  slots: [
    { slotId: 's1', exerciseId: A.id },
    { slotId: 's2', exerciseId: B.id },
    { slotId: 's3', exerciseId: C.id },
  ],
  createdAt: 1000,
  updatedAt: 1000,
};

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

const saveExport = vi.fn();
vi.mock('../../platform/fileExport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../platform/fileExport')>();
  return { ...actual, saveExport: (...args: unknown[]) => saveExport(...args) };
});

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

async function openEditor() {
  await db.templates.add(PUSH);
  window.location.hash = `#/workouts/${PUSH.id}`;
  render(<App />);
  await screen.findByRole('heading', { name: workoutsCopy.editor.titleEdit, level: 1 });
}

function press(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('Reorder and remove exercises in a saved workout (TMPL-02)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('moves C up, removes A and saves: slots keep their slotIds in the new order', async () => {
    await openEditor();

    press(sessionCopy.reorder.moveUp(C.name));
    press(workoutsCopy.editor.remove(A.name));
    press(workoutsCopy.editor.save);

    await waitFor(async () => {
      const stored = await db.templates.get(PUSH.id);
      expect(stored?.slots).toEqual([
        { slotId: 's3', exerciseId: C.id },
        { slotId: 's2', exerciseId: B.id },
      ]);
    });
    const stored = await db.templates.get(PUSH.id);
    expect(stored?.updatedAt).toBeGreaterThan(PUSH.updatedAt);
  });

  it('disables Move up on the first row and Move down on the last', async () => {
    await openEditor();

    expect(
      (
        screen.getByRole('button', {
          name: sessionCopy.reorder.moveUp(A.name),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole('button', {
          name: sessionCopy.reorder.moveDown(C.name),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole('button', {
          name: sessionCopy.reorder.moveUp(B.name),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });

  it('keeps focus on the moved row, announces the position and writes nothing before Save', async () => {
    await openEditor();

    press(sessionCopy.reorder.moveUp(B.name));

    // B is now first, so its Move up is disabled and focus goes to the other arrow.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: sessionCopy.reorder.moveDown(B.name) }),
      ),
    );
    expect(screen.getByText(sessionCopy.reorder.moved(B.name, 1, 3))).toBeTruthy();
    expect((await db.templates.get(PUSH.id))?.slots.map((slot) => slot.slotId)).toEqual([
      's1',
      's2',
      's3',
    ]);

    press(sessionCopy.reorder.moveDown(B.name));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: sessionCopy.reorder.moveDown(B.name) }),
      ),
    );
    expect(screen.getByText(sessionCopy.reorder.moved(B.name, 2, 3))).toBeTruthy();
  });

  it('moves focus to the next row Remove, else the previous row, else the Add row', async () => {
    await openEditor();

    press(workoutsCopy.editor.remove(B.name));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: workoutsCopy.editor.remove(C.name) }),
      ),
    );

    press(workoutsCopy.editor.remove(C.name));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: workoutsCopy.editor.remove(A.name) }),
      ),
    );

    press(workoutsCopy.editor.remove(A.name));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: workoutsCopy.editor.addExercise }),
      ),
    );
    expect(await db.templates.count()).toBe(1);
    expect((await db.templates.get(PUSH.id))?.slots).toHaveLength(3);
  });
});

function pressBack() {
  act(() => {
    dispatchBack({ path: window.location.hash.slice(1), canGoBack: true });
  });
}

function nameField(): HTMLInputElement {
  return screen.getByLabelText(workoutsCopy.editor.nameLabel) as HTMLInputElement;
}

/** The editor was opened as a deep link, so leaving replaces it with its parent list. */
const HASH_AFTER_LEAVING = ['#/workouts'];

describe('Unsaved-changes guard (TMPL-02)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('asks again after Keep editing: the next Back opens Discard changes? again', async () => {
    await openEditor();
    fireEvent.change(nameField(), { target: { value: 'Push A' } });

    pressBack();
    expect(await screen.findByText(workoutsCopy.editor.discard.title)).toBeTruthy();
    expect(screen.getByText(workoutsCopy.editor.discard.bodyExisting('Push'))).toBeTruthy();

    press(workoutsCopy.editor.discard.keep);
    await waitFor(() => expect(screen.queryByText(workoutsCopy.editor.discard.title)).toBeNull());

    pressBack();
    expect(await screen.findByText(workoutsCopy.editor.discard.title)).toBeTruthy();
    expect(window.location.hash).toBe(`#/workouts/${PUSH.id}`);
  });

  it('Discard changes leaves without writing', async () => {
    await openEditor();
    fireEvent.change(nameField(), { target: { value: 'Push A' } });
    press(sessionCopy.reorder.moveUp(C.name));

    pressBack();
    await screen.findByText(workoutsCopy.editor.discard.title);
    press(workoutsCopy.editor.discard.confirm);

    await waitFor(() => expect(HASH_AFTER_LEAVING).toContain(window.location.hash));
    const stored = await db.templates.get(PUSH.id);
    expect(stored?.name).toBe('Push');
    expect(stored?.updatedAt).toBe(PUSH.updatedAt);
    expect(stored?.slots.map((slot) => slot.slotId)).toEqual(['s1', 's2', 's3']);
  });

  it('a clean editor leaves at once on the header Back', async () => {
    await openEditor();

    press(workoutsCopy.editor.back);

    await waitFor(() => expect(HASH_AFTER_LEAVING).toContain(window.location.hash));
    expect(screen.queryByText(workoutsCopy.editor.discard.title)).toBeNull();
  });

  it('a dirty editor asks on the header Back too, and a revert to the loaded state is clean', async () => {
    await openEditor();
    fireEvent.change(nameField(), { target: { value: 'Push A' } });
    fireEvent.change(nameField(), { target: { value: 'Push' } });

    pressBack();
    // Back with no changes goes to history: nothing was registered, so no dialog opens.
    expect(screen.queryByText(workoutsCopy.editor.discard.title)).toBeNull();

    fireEvent.change(nameField(), { target: { value: 'Other' } });
    press(workoutsCopy.editor.back);
    expect(await screen.findByText(workoutsCopy.editor.discard.title)).toBeTruthy();
  });

  it('says the new workout will not be saved', async () => {
    window.location.hash = '#/workouts/new';
    render(<App />);
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleNew, level: 1 });
    expect(screen.queryByRole('button', { name: workoutsCopy.editor.menu })).toBeNull();

    // Untouched: Back leaves at once.
    pressBack();
    expect(screen.queryByText(workoutsCopy.editor.discard.title)).toBeNull();

    fireEvent.change(nameField(), { target: { value: 'Pull' } });
    press(workoutsCopy.editor.back);
    expect(await screen.findByText(workoutsCopy.editor.discard.title)).toBeTruthy();
    expect(screen.getByText(workoutsCopy.editor.discard.bodyNew)).toBeTruthy();
  });
});

function finishedFromPush(): Session {
  return {
    id: 'session-1',
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 2000,
    endedAt: 3000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: PUSH.id,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

async function openDeleteDialog() {
  fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.menu }));
  fireEvent.click(
    await screen.findByRole('menuitem', { name: workoutsCopy.editor.deleteWorkout.menuItem }),
  );
  await screen.findByText(workoutsCopy.editor.deleteWorkout.title('Push'));
}

describe('Delete a saved workout (TMPL-02, D-04)', () => {
  beforeEach(async () => {
    vi.mocked(requestBackup).mockClear();
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('asks first; Keep workout writes nothing', async () => {
    await openEditor();
    await openDeleteDialog();
    expect(screen.getByText(workoutsCopy.editor.deleteWorkout.body)).toBeTruthy();

    press(workoutsCopy.editor.deleteWorkout.keep);

    await waitFor(() =>
      expect(screen.queryByText(workoutsCopy.editor.deleteWorkout.title('Push'))).toBeNull(),
    );
    expect(await db.templates.get(PUSH.id)).toBeTruthy();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('deletes the workout, keeps the session that came from it, backs up and lands on #/workouts', async () => {
    await db.sessions.add(finishedFromPush());
    await openEditor();
    await openDeleteDialog();

    press(workoutsCopy.editor.deleteWorkout.confirm);

    await waitFor(() => expect(window.location.hash).toBe('#/workouts'));
    expect(await db.templates.get(PUSH.id)).toBeUndefined();
    const session = await db.sessions.get('session-1');
    expect(session?.sourceTemplateId).toBe(PUSH.id);
    expect(requestBackup).toHaveBeenCalledWith('workout-change');
  });

  it('keeps the dialog open with the failure line when the delete is rejected', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.templates, 'delete').mockRejectedValue(new Error('disk full'));
    await openEditor();
    await openDeleteDialog();

    press(workoutsCopy.editor.deleteWorkout.confirm);

    expect(await screen.findByText(workoutsCopy.editor.deleteWorkout.failed)).toBeTruthy();
    expect(screen.getByText(workoutsCopy.editor.deleteWorkout.title('Push'))).toBeTruthy();
    expect(window.location.hash).toBe(`#/workouts/${PUSH.id}`);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('Android Back closes the Workout menu and the Delete dialog first and writes nothing', async () => {
    await openEditor();
    fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.menu }));
    await screen.findByRole('menuitem', { name: workoutsCopy.editor.deleteWorkout.menuItem });

    pressBack();
    await waitFor(() =>
      expect(
        screen.queryByRole('menuitem', { name: workoutsCopy.editor.deleteWorkout.menuItem }),
      ).toBeNull(),
    );

    await openDeleteDialog();
    pressBack();
    await waitFor(() =>
      expect(screen.queryByText(workoutsCopy.editor.deleteWorkout.title('Push'))).toBeNull(),
    );
    expect(await db.templates.get(PUSH.id)).toBeTruthy();
    expect(window.location.hash).toBe(`#/workouts/${PUSH.id}`);
  });
});

describe('Export one saved workout from the editor menu', () => {
  beforeEach(async () => {
    saveExport.mockReset();
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  async function pressExport() {
    fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.menu }));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: workoutsCopy.editor.exportWorkout }),
    );
  }

  it('saves a file holding only this workout, with its exercises in order', async () => {
    saveExport.mockResolvedValue('downloaded');
    await db.templates.add({ ...PUSH, id: 'tpl-other', name: 'Other', createdAt: 500 });
    await openEditor();

    await pressExport();

    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1));
    const [fileName, json, title] = saveExport.mock.calls[0] as [string, string, string];
    expect(fileName).toMatch(/^training-workouts-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    expect(title).toBe(workoutsCopy.file.shareTitle);
    const parsed = parseWorkoutFile(json);
    if (!parsed.ok) throw new Error(`export did not re-parse: ${parsed.reason} ${parsed.at}`);
    expect(parsed.file.workouts).toHaveLength(1);
    expect(parsed.file.workouts[0]?.name).toBe('Push');
    expect(parsed.file.workouts[0]?.exercises.map((entry) => entry.name)).toEqual([
      A.name,
      B.name,
      C.name,
    ]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the failure line when saving the file fails, and clears it on the next menu open', async () => {
    saveExport.mockRejectedValue(new Error('disk full'));
    await openEditor();

    await pressExport();

    expect((await screen.findByRole('alert')).textContent).toBe(workoutsCopy.editor.exportFailed);

    fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.menu }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});

async function searchFor(query: string) {
  fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.addExercise }));
  const search = await screen.findByRole('textbox', { name: sessionCopy.start.exerciseField });
  fireEvent.change(search, { target: { value: query } });
}

function rowOf(name: string): HTMLElement {
  const row = screen
    .getByRole('button', { name: sessionCopy.reorder.moveUp(name) })
    .closest('[data-editor-row]');
  if (!(row instanceof HTMLElement)) throw new Error(`No editor row for ${name}`);
  return row;
}

describe("The 'In workout' search mode and the duplicate highlight (TMPL-02, D-05)", () => {
  const scrollIntoView = vi.fn();

  beforeEach(async () => {
    scrollIntoView.mockClear();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    vi.mocked(requestBackup).mockClear();
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it("titles the sheet 'Add exercise' and tags exercises already in the draft 'In workout'", async () => {
    await openEditor();
    await searchFor('alpha');

    expect(screen.getByRole('heading', { name: 'Add exercise', level: 2 })).toBeTruthy();
    const row = await screen.findByRole('button', { name: /^Alpha Press/ });
    expect(row.textContent).toContain(workoutsCopy.editor.inWorkout);
    expect(row.textContent).not.toContain('In session');
  });

  it('appends a new pick and focuses its Move up button', async () => {
    await openEditor();
    await searchFor('delta');
    fireEvent.click(await screen.findByRole('button', { name: /^Delta Dip/ }));

    const up = await screen.findByRole('button', { name: sessionCopy.reorder.moveUp(D.name) });
    await waitFor(() => expect(document.activeElement).toBe(up));
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(4);
    // Appended at the end: its Move down is the disabled one.
    expect(
      (
        screen.getByRole('button', {
          name: sessionCopy.reorder.moveDown(D.name),
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('points at the existing row for a pick already listed, until the next edit', async () => {
    await openEditor();
    await searchFor('bravo');
    fireEvent.click(await screen.findByRole('button', { name: /^Bravo Row/ }));

    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: sessionCopy.start.exerciseField })).toBeNull(),
    );
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(3);
    expect(screen.getByText(workoutsCopy.editor.duplicate(B.name))).toBeTruthy();
    expect(rowOf(B.name).hasAttribute('data-highlighted')).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
      ),
    );

    // The next edit clears the outline and the note.
    press(sessionCopy.reorder.moveDown(B.name));
    expect(screen.queryByText(workoutsCopy.editor.duplicate(B.name))).toBeNull();
    expect(rowOf(B.name).hasAttribute('data-highlighted')).toBe(false);
  });

  it('shows a failure line and adds no row when reading the picked exercise fails (WR-02)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await openEditor();
    await searchFor('delta');
    const pick = await screen.findByRole('button', { name: /^Delta Dip/ });
    vi.spyOn(db.exercises, 'get').mockRejectedValue(new Error('read failed'));
    fireEvent.click(pick);

    expect((await screen.findByRole('alert')).textContent).toBe(workoutsCopy.editor.pickFailed);
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(3);

    // The next edit clears the line.
    press(sessionCopy.reorder.moveDown(A.name));
    expect(screen.queryByText(workoutsCopy.editor.pickFailed)).toBeNull();
  });
});

describe('Leaving the editor never steps out of the app (WR-04)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C, D]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('replaces a deep-linked editor with the Saved list although the tab history is long', async () => {
    // Pages before the app: a long window.history.length says nothing about in-app entries.
    window.history.pushState(null, '', '#/earlier-one');
    window.history.pushState(null, '', '#/earlier-two');
    expect(window.history.length).toBeGreaterThan(1);
    const back = vi.spyOn(window.history, 'back');
    await openEditor();

    press(workoutsCopy.editor.back);

    await waitFor(() => expect(window.location.hash).toBe('#/workouts'));
    expect(back).not.toHaveBeenCalled();
  });

  it('steps back in history when the editor was opened from the Saved list', async () => {
    await db.templates.add(PUSH);
    window.location.hash = '#/workouts';
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }));
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleEdit, level: 1 });
    const back = vi.spyOn(window.history, 'back');

    press(workoutsCopy.editor.back);

    expect(back).toHaveBeenCalledOnce();
    await waitFor(() => expect(window.location.hash).toBe('#/workouts'));
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type Template } from '../../db/schema';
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

const PRESS = exercise('test:press', 'Test Press');
const ROW = exercise('test:row', 'Test Row');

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

/** Opens the add sheet, searches and taps the result. */
async function addExercise(query: string, name: RegExp) {
  fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.editor.addExercise }));
  const search = await screen.findByRole('textbox', { name: sessionCopy.start.exerciseField });
  fireEvent.change(search, { target: { value: query } });
  fireEvent.click(await screen.findByRole('button', { name }));
}

describe('Create a saved workout from Train (TMPL-01, SESS-04)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([PRESS, ROW]);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('creates Push with two exercises and lists it on Train with its exercise count', async () => {
    render(<App />);
    expect(await screen.findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();

    fireEvent.click(await screen.findByRole('link', { name: workoutsCopy.list.newButton }));
    await waitFor(() => expect(window.location.hash).toBe('#/workouts/new'));
    expect(
      screen.getByRole('heading', { name: workoutsCopy.editor.titleNew, level: 1 }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(workoutsCopy.editor.nameLabel), {
      target: { value: 'Push' },
    });
    await addExercise('test pr', /^Test Press/);
    expect(await screen.findByText('Test Press')).toBeTruthy();
    await addExercise('test ro', /^Test Row/);
    expect(await screen.findByText('Test Row')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect(
      await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }),
    ).toBeTruthy();
    expect(await screen.findByText(workoutsCopy.list.metaNever(2))).toBeTruthy();
    const rows = await db.templates.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Push', label: 'Push', labelKey: 'push' });
    expect(rows[0]?.slots.map((slot) => slot.exerciseId)).toEqual([PRESS.id, ROW.id]);
  });
});

const PUSH: Template = {
  id: 'tpl-push',
  name: 'Push',
  label: 'Push',
  labelKey: 'push',
  slots: [
    { slotId: 'slot-press', exerciseId: PRESS.id },
    { slotId: 'slot-row', exerciseId: ROW.id },
  ],
  createdAt: 1000,
  updatedAt: 1000,
};

function finishedSession(id: string, label: string, startedAt: number): Session {
  return {
    id,
    label,
    labelKey: label.toLowerCase(),
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function nameField(): HTMLInputElement {
  return screen.getByLabelText(workoutsCopy.editor.nameLabel) as HTMLInputElement;
}

function labelField(): HTMLInputElement {
  return screen.getByLabelText(workoutsCopy.editor.labelLabel) as HTMLInputElement;
}

describe('Edit a saved workout and the list and editor states (TMPL-02, SESS-04)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([PRESS, ROW]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('opens the stored workout, renames it and keeps the label', async () => {
    await db.templates.add(PUSH);
    render(<App />);

    fireEvent.click(await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }));
    await waitFor(() => expect(window.location.hash).toBe('#/workouts/tpl-push'));
    expect(
      await screen.findByRole('heading', { name: workoutsCopy.editor.titleEdit, level: 1 }),
    ).toBeTruthy();
    expect(nameField().value).toBe('Push');
    expect(labelField().value).toBe('Push');
    expect(screen.getByText('Test Press')).toBeTruthy();
    expect(screen.getByText('Test Row')).toBeTruthy();

    fireEvent.change(nameField(), { target: { value: 'Push A' } });
    expect(labelField().value).toBe('Push');
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect(
      await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push A') }),
    ).toBeTruthy();
    const stored = await db.templates.get(PUSH.id);
    expect(stored).toMatchObject({ name: 'Push A', label: 'Push', labelKey: 'push' });
    expect(stored?.slots.map((slot) => slot.slotId)).toEqual(['slot-press', 'slot-row']);
  });

  it('leaves without a write when nothing changed', async () => {
    await db.templates.add(PUSH);
    render(<App />);

    fireEvent.click(await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }));
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleEdit, level: 1 });
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect((await db.templates.get(PUSH.id))?.updatedAt).toBe(1000);
  });

  it('says so for an unknown workout and Back to workouts replaces the route', async () => {
    window.location.hash = '#/workouts/unknown';
    render(<App />);

    expect(await screen.findByText(workoutsCopy.editor.missing)).toBeTruthy();
    const before = window.history.length;
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.backToWorkouts }));

    await waitFor(() => expect(window.location.hash).toBe('#/workouts'));
    expect(window.history.length).toBe(before);
  });

  it('validates on Save only: an empty name, then no exercises, and writes nothing', async () => {
    window.location.hash = '#/workouts/new';
    render(<App />);
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleNew, level: 1 });

    // Nothing is flagged while the form is untouched.
    expect(screen.queryByText(workoutsCopy.editor.nameRequired)).toBeNull();
    labelField().focus();
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect(await screen.findByText(workoutsCopy.editor.nameRequired)).toBeTruthy();
    expect(document.activeElement).toBe(nameField());

    fireEvent.change(nameField(), { target: { value: 'Push' } });
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect(await screen.findByText(workoutsCopy.editor.exercisesRequired)).toBeTruthy();
    expect(await db.templates.count()).toBe(0);
  });

  it('shows the failure line and keeps every edit when the write is rejected', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.templates, 'add').mockRejectedValue(new Error('disk full'));
    window.location.hash = '#/workouts/new';
    render(<App />);
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleNew, level: 1 });

    fireEvent.change(nameField(), { target: { value: 'Push' } });
    await addExercise('test pr', /^Test Press/);
    await screen.findByText('Test Press');
    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect((await screen.findByRole('alert')).textContent).toBe(workoutsCopy.editor.saveFailed);
    expect(nameField().value).toBe('Push');
    expect(screen.getByText('Test Press')).toBeTruthy();
    expect(window.location.hash).toBe('#/workouts/new');
  });

  it('mirrors the name into the label until a chip is tapped, then stops', async () => {
    await db.sessions.add(finishedSession('s1', 'Legs', 1000));
    window.location.hash = '#/workouts/new';
    render(<App />);
    await screen.findByRole('heading', { name: workoutsCopy.editor.titleNew, level: 1 });

    fireEvent.change(nameField(), { target: { value: 'Pu' } });
    expect(labelField().value).toBe('Pu');

    fireEvent.click(await screen.findByRole('button', { name: 'Legs' }));
    expect(labelField().value).toBe('Legs');

    fireEvent.change(nameField(), { target: { value: 'Pull' } });
    expect(labelField().value).toBe('Legs');
  });

  it('shows the empty heading and body with no workouts', async () => {
    render(<App />);

    expect(await screen.findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(screen.getByText(workoutsCopy.list.emptyBody)).toBeTruthy();
  });

  it('shows the error line when the saved-workouts query throws', async () => {
    vi.spyOn(db.templates, 'toArray').mockRejectedValue(new Error('read failed'));
    render(<App />);

    expect(await screen.findByText(workoutsCopy.list.error)).toBeTruthy();
    // The failure stays local to the list: the Improvise block above it still renders.
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
  });
});

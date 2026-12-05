// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise } from '../../db/schema';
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
    await addExercise('test pr', /Test Press/);
    expect(await screen.findByText('Test Press')).toBeTruthy();
    await addExercise('test ro', /Test Row/);
    expect(await screen.findByText('Test Row')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: workoutsCopy.editor.save }));

    expect(
      await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }),
    ).toBeTruthy();
    expect(await screen.findByText(workoutsCopy.exerciseCount(2))).toBeTruthy();
    const rows = await db.templates.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Push', label: 'Push', labelKey: 'push' });
    expect(rows[0]?.slots.map((slot) => slot.exerciseId)).toEqual([PRESS.id, ROW.id]);
  });
});

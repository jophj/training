// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Template } from '../../db/schema';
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
    await db.exercises.bulkPut([A, B, C]);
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

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Template } from '../../db/schema';
import { App } from '../App';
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

const A = exercise('test:a', 'Test Alpha');
const B = exercise('test:b', 'Test Bravo');
const C = exercise('test:c', 'Test Charlie');

const PUSH: Template = {
  id: 'tpl-push',
  name: 'Push',
  label: 'Push',
  labelKey: 'push',
  slots: [
    { slotId: 'slot-a', exerciseId: A.id },
    { slotId: 'slot-b', exerciseId: B.id },
    { slotId: 'slot-c', exerciseId: C.id },
  ],
  createdAt: 1000,
  updatedAt: 2000,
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

describe('Start a session from a saved workout (SESS-03)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 5, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C]);
    await db.templates.put(PUSH);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('one tap on Start opens /session with the cards in saved order and the first one expanded', async () => {
    render(<App />);

    fireEvent.click(
      await screen.findByRole('button', { name: workoutsCopy.list.startLabel('Push') }),
    );

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    // Only the expanded card has an h2 name; the others are collapsed buttons.
    expect(await screen.findByRole('heading', { name: 'Test Alpha', level: 2 })).toBeTruthy();
    const collapsed = screen
      .getAllByRole('button', { expanded: false })
      .filter((button) => button.getAttribute('aria-haspopup') === null)
      .map((button) => button.textContent ?? '');
    expect(collapsed).toHaveLength(2);
    expect(collapsed[0]).toContain('Test Bravo');
    expect(collapsed[1]).toContain('Test Charlie');
    expect(screen.queryByRole('heading', { name: 'Test Bravo', level: 2 })).toBeNull();

    const sessions = await db.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      status: 'active',
      label: 'Push',
      sourceTemplateId: PUSH.id,
      baseSlots: PUSH.slots,
      baseTemplateUpdatedAt: PUSH.updatedAt,
    });
    const cards = (await db.sessionExercises.toArray()).sort((x, y) => x.order - y.order);
    expect(cards.map((card) => [card.exerciseId, card.slotId])).toEqual([
      [A.id, 'slot-a'],
      [B.id, 'slot-b'],
      [C.id, 'slot-c'],
    ]);
  });
});

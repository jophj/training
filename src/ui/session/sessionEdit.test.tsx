// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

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

const ROW: Exercise = {
  ...PRESS,
  id: 'test:row',
  name: 'Test Row',
  nameKey: 'test row',
  primaryMuscle: 'lats',
};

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

async function seedActiveSession(exerciseIds: readonly string[]) {
  const session: Session = {
    id: 'live',
    label: 'Pull',
    labelKey: 'pull',
    status: 'active',
    startedAt: Date.now() - 600_000,
    endedAt: null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.bulkPut(
    exerciseIds.map((exerciseId, order) => ({
      id: `se${order}`,
      sessionId: 'live',
      exerciseId,
      order,
      slotId: null,
      swappedFromExerciseId: null,
    })),
  );
}

/** The collapsed exercise cards: the header's Session menu button is also aria-expanded=false. */
function collapsedCards(): HTMLElement[] {
  return screen
    .getAllByRole('button', { expanded: false })
    .filter((button) => button.getAttribute('aria-haspopup') === null);
}

/** Types a query into the open search sheet and taps the row for `name`. */
async function pickFromSearch(query: string, name: string) {
  const sheet = await screen.findByRole('dialog');
  fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: query } });
  fireEvent.click(await within(sheet).findByRole('button', { name: new RegExp(name) }));
}

describe('Add exercise mid-session (SESS-06)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([PRESS, ROW]);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('appends the picked exercise as an expanded card and collapses the previous one', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.card.add }));
    await pickFromSearch('row', 'Test Row');

    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Test Press' })).toBeNull();
    const collapsed = collapsedCards();
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]?.textContent).toContain('Test Press');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const cards = await db.sessionExercises.where('sessionId').equals('live').sortBy('order');
    expect(cards.map((card) => [card.exerciseId, card.order])).toEqual([
      [PRESS.id, 0],
      [ROW.id, 1],
    ]);
  });

  it('expands the existing card instead of adding a duplicate', async () => {
    await seedActiveSession([PRESS.id, ROW.id]);
    render(<App />);

    // The highest order (Test Row) opens first.
    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.card.add }));
    await pickFromSearch('press', 'Test Press');

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Test Row' })).toBeNull();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sessionExercises.count()).toBe(2);
  });
});

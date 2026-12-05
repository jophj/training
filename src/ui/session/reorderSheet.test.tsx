// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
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

const A = exercise('test:a', 'Alpha Press');
const B = exercise('test:b', 'Bravo Row');
const C = exercise('test:c', 'Charlie Curl');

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

async function storedOrder() {
  const cards = await db.sessionExercises.where('sessionId').equals('live').sortBy('order');
  return cards.map((card) => [card.exerciseId, card.order]);
}

/** Opens the Session menu and taps Reorder exercises; returns the sheet. */
async function openReorderSheet() {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: sessionCopy.reorder.menuItem }));
  return screen.findByRole('dialog');
}

/** The exercise names of the sheet rows, top to bottom (read from the Move up buttons). */
function rowNames(sheet: HTMLElement): string[] {
  return within(sheet)
    .getAllByRole('button', { name: /^Move .* up$/ })
    .map((button) => (button.getAttribute('aria-label') ?? '').replace(/^Move (.*) up$/, '$1'));
}

describe('Reorder exercises during a session (SESS-09)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('moves B above A: the stored order follows and the rows read B, A, C', async () => {
    await seedActiveSession([A.id, B.id, C.id]);
    render(<App />);

    const sheet = await openReorderSheet();
    expect(within(sheet).getByRole('heading', { name: sessionCopy.reorder.title })).toBeTruthy();
    expect(rowNames(sheet)).toEqual(['Alpha Press', 'Bravo Row', 'Charlie Curl']);

    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
    );

    await waitFor(() =>
      expect(rowNames(sheet)).toEqual(['Bravo Row', 'Alpha Press', 'Charlie Curl']),
    );
    expect(await storedOrder()).toEqual([
      [B.id, 0],
      [A.id, 1],
      [C.id, 2],
    ]);
  });
});

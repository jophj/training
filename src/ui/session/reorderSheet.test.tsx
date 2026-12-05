// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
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
    durationSeconds: null,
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

  it('hides Reorder exercises when the session has one exercise', async () => {
    await seedActiveSession([A.id]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    expect(await screen.findByRole('menuitem', { name: sessionCopy.header.discard })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: sessionCopy.reorder.menuItem })).toBeNull();
  });

  it('offers Reorder exercises as the first menu item', async () => {
    await seedActiveSession([A.id, B.id]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    const items = await screen.findAllByRole('menuitem');
    expect(items[0]?.textContent).toBe(sessionCopy.reorder.menuItem);
  });

  it('disables Move up on the first row and Move down on the last', async () => {
    await seedActiveSession([A.id, B.id, C.id]);
    render(<App />);

    const sheet = await openReorderSheet();
    const button = (name: string) =>
      within(sheet).getByRole('button', { name }) as HTMLButtonElement;
    expect(button(sessionCopy.reorder.moveUp(A.name)).disabled).toBe(true);
    expect(button(sessionCopy.reorder.moveDown(A.name)).disabled).toBe(false);
    expect(button(sessionCopy.reorder.moveUp(C.name)).disabled).toBe(false);
    expect(button(sessionCopy.reorder.moveDown(C.name)).disabled).toBe(true);
  });

  it('keeps focus on the same button of the moved row and announces the position', async () => {
    await seedActiveSession([A.id, B.id, C.id]);
    render(<App />);

    const sheet = await openReorderSheet();
    const moveCUp = () =>
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(C.name) });
    fireEvent.click(moveCUp());

    await waitFor(() => expect(document.activeElement).toBe(moveCUp()));
    expect(within(sheet).getByText('Charlie Curl moved to position 2 of 3.')).toBeTruthy();
    expect(sessionCopy.reorder.moved('Charlie Curl', 2, 3)).toBe(
      'Charlie Curl moved to position 2 of 3.',
    );
    const region = within(sheet).getByRole('status');
    expect(region.getAttribute('aria-live')).toBe('polite');

    // Moving C to the first row disables its Move up: focus goes to its Move down.
    fireEvent.click(moveCUp());
    const moveCDown = () =>
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveDown(C.name) });
    await waitFor(() => expect(document.activeElement).toBe(moveCDown()));
    expect((moveCUp() as HTMLButtonElement).disabled).toBe(true);
    expect(within(sheet).getByText('Charlie Curl moved to position 1 of 3.')).toBeTruthy();
    expect(rowNames(sheet)).toEqual(['Charlie Curl', 'Alpha Press', 'Bravo Row']);
  });

  /** Makes only the reorder transaction (rw over sessions and sessionExercises) wait or fail. */
  function interceptReorder(behavior: { release: Promise<void> } | 'reject') {
    const original = db.transaction.bind(db) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(db, 'transaction').mockImplementation(((...args: unknown[]) => {
      const tables = args[1];
      const isReorder =
        args[0] === 'rw' &&
        Array.isArray(tables) &&
        tables.length === 2 &&
        tables[1] === db.sessionExercises;
      if (!isReorder) return original(...args);
      if (behavior === 'reject') return Promise.reject(new Error('x'));
      return behavior.release.then(() => original(...args));
    }) as unknown as typeof db.transaction);
  }

  it('disables both buttons of every row while a write is in flight', async () => {
    await seedActiveSession([A.id, B.id, C.id]);
    render(<App />);
    const sheet = await openReorderSheet();

    let release: () => void = () => {};
    interceptReorder({ release: new Promise<void>((resolve) => (release = resolve)) });
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
    );

    await waitFor(() => {
      const arrows = within(sheet).getAllByRole('button', {
        name: /^Move /,
      }) as HTMLButtonElement[];
      expect(arrows).toHaveLength(6);
      expect(arrows.every((arrow) => arrow.disabled)).toBe(true);
    });
    // Nothing is written while the first move waits.
    expect(await storedOrder()).toEqual([
      [A.id, 0],
      [B.id, 1],
      [C.id, 2],
    ]);

    release();
    await waitFor(() =>
      expect(rowNames(sheet)).toEqual(['Bravo Row', 'Alpha Press', 'Charlie Curl']),
    );
    await waitFor(() => {
      const moveAUp = within(sheet).getByRole('button', {
        name: sessionCopy.reorder.moveUp(A.name),
      }) as HTMLButtonElement;
      expect(moveAUp.disabled).toBe(false);
    });
    expect(await storedOrder()).toEqual([
      [B.id, 0],
      [A.id, 1],
      [C.id, 2],
    ]);
  });

  it('shows a failure line and keeps the stored order when the write is rejected', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await seedActiveSession([A.id, B.id, C.id]);
    render(<App />);
    const sheet = await openReorderSheet();

    interceptReorder('reject');
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
    );

    const alert = await within(sheet).findByRole('alert');
    expect(alert.textContent).toBe(sessionCopy.reorder.failed);
    expect(sessionCopy.reorder.failed).toBe('Order not saved. Try again.');
    expect(rowNames(sheet)).toEqual(['Alpha Press', 'Bravo Row', 'Charlie Curl']);
    expect(await storedOrder()).toEqual([
      [A.id, 0],
      [B.id, 1],
      [C.id, 2],
    ]);
    // The buttons are usable again for another try.
    await waitFor(() =>
      expect(
        (
          within(sheet).getByRole('button', {
            name: sessionCopy.reorder.moveUp(B.name),
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
  });

  it('closes with Done and leaves the order as moved', async () => {
    await seedActiveSession([A.id, B.id]);
    render(<App />);
    const sheet = await openReorderSheet();

    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
    );
    await waitFor(() => expect(rowNames(sheet)).toEqual(['Bravo Row', 'Alpha Press']));
    fireEvent.click(within(sheet).getByRole('button', { name: sessionCopy.reorder.done }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await storedOrder()).toEqual([
      [B.id, 0],
      [A.id, 1],
    ]);
  });

  it('closes with Back and changes nothing', async () => {
    await seedActiveSession([A.id, B.id]);
    render(<App />);
    await openReorderSheet();

    act(() => {
      expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await storedOrder()).toEqual([
      [A.id, 0],
      [B.id, 1],
    ]);
    expect(window.location.hash).toBe('#/session');
  });

  it('keeps the expanded card expanded after it is moved', async () => {
    await seedActiveSession([A.id, B.id, C.id]);
    // The newest logged set is on B, so B is the expanded card.
    await db.sets.put({
      id: 'set-b',
      sessionId: 'live',
      sessionExerciseId: 'se1',
      exerciseId: B.id,
      index: 0,
      weightCentikg: 8000,
      reps: 8,
      rirHalves: 2,
      kind: 'normal',
      loggedAt: Date.now() - 1000,
    });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Bravo Row' })).toBeTruthy();

    const sheet = await openReorderSheet();
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.reorder.moveUp(B.name) }),
    );
    await waitFor(() =>
      expect(rowNames(sheet)).toEqual(['Bravo Row', 'Alpha Press', 'Charlie Curl']),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: sessionCopy.reorder.done }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(screen.getByRole('heading', { name: 'Bravo Row' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Alpha Press' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Charlie Curl' })).toBeNull();
  });
});

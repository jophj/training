// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
import { App } from '../App';
import { exercisesCopy } from '../copy/exercises';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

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

/** The collapsed exercise cards: the header's Session menu button is also aria-expanded=false. */
function collapsedCards(): HTMLElement[] {
  return screen
    .getAllByRole('button', { expanded: false })
    .filter((button) => button.getAttribute('aria-haspopup') === null);
}

/** Opens the expanded card's Exercise menu. */
async function openExerciseMenu() {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.menu }));
}

/** Picks Remove exercise from the card's Exercise menu. */
async function chooseRemove() {
  await openExerciseMenu();
  fireEvent.click(await screen.findByRole('menuitem', { name: sessionCopy.card.remove }));
}

/** Types a query into the open search sheet and taps the row for `name`. */
async function pickFromSearch(query: string, name: string) {
  const sheet = await screen.findByRole('dialog');
  fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: query } });
  fireEvent.click(await within(sheet).findByRole('button', { name: new RegExp(`^${name}`) }));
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

    // The lowest order (Test Press) opens first.
    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.card.add }));
    await pickFromSearch('row', 'Test Row');

    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Test Press' })).toBeNull();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sessionExercises.count()).toBe(2);
  });
});

async function seedSet(sessionExerciseId: string, exerciseId: string, index: number) {
  await db.sets.put({
    id: `set-${sessionExerciseId}-${index}`,
    sessionId: 'live',
    sessionExerciseId,
    exerciseId,
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: Date.now() - 1000 + index,
  });
}

describe('Swap and remove mid-session (SESS-07, SESS-08)', () => {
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

  it('swaps a card with no sets in place and names the card being replaced', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.swap }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(exercisesCopy.search.titles.swap)).toBeTruthy();
    expect(sheet.textContent).toContain(
      `${exercisesCopy.search.swapReplacing} Test Press ${exercisesCopy.search.swapScope}`,
    );
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'row' } });
    fireEvent.click(await within(sheet).findByRole('button', { name: /^Test Row/ }));

    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const swapped = await db.sessionExercises.get('se0');
    expect(swapped?.exerciseId).toBe(ROW.id);
    expect(swapped?.swappedFromExerciseId).toBe(PRESS.id);
    expect(swapped?.order).toBe(0);
  });

  it('shows the failure under the field and changes nothing when the swap fails', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.swap }));
    const sheet = await screen.findByRole('dialog');
    // The card is gone by the time the user picks: the swap finds no card.
    await db.sessionExercises.delete('se0');
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'row' } });
    fireEvent.click(await within(sheet).findByRole('button', { name: /^Test Row/ }));

    expect(await within(sheet).findByText(sessionCopy.card.addFailed)).toBeTruthy();
    expect(await db.sessionExercises.count()).toBe(0);
  });

  it('does not offer Swap on a card that has a logged set', async () => {
    await seedActiveSession([PRESS.id]);
    await seedSet('se0', PRESS.id, 0);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: sessionCopy.card.swap })).toBeNull();
    expect(screen.getByRole('button', { name: sessionCopy.card.menu })).toBeTruthy();
  });

  it('closes the search sheet with Back and changes nothing', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.add }));
    await screen.findByRole('dialog');
    act(() => {
      expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sessionExercises.count()).toBe(1);
    expect(window.location.hash).toBe('#/session');
  });

  it('removes a card with no sets at once, without a dialog', async () => {
    await seedActiveSession([PRESS.id, ROW.id]);
    render(<App />);

    // Test Press (lowest order) is expanded.
    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    await chooseRemove();

    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await db.sessionExercises.get('se0')).toBeUndefined();
    // The remaining card is renumbered to order 0.
    expect((await db.sessionExercises.get('se1'))?.order).toBe(0);
  });

  it('asks before removing a card with sets, and Keep exercise changes nothing', async () => {
    await seedActiveSession([PRESS.id]);
    await seedSet('se0', PRESS.id, 0);
    await seedSet('se0', PRESS.id, 1);
    render(<App />);

    await chooseRemove();
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(sessionCopy.dialogs.remove.title('Test Press'))).toBeTruthy();
    expect(within(dialog).getByText(sessionCopy.dialogs.remove.body(2))).toBeTruthy();
    expect(await db.sets.count()).toBe(2);

    fireEvent.click(within(dialog).getByRole('button', { name: sessionCopy.dialogs.remove.keep }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.sessionExercises.count()).toBe(1);
    expect(await db.sets.count()).toBe(2);
  });

  it('deletes the card and its sets when Remove exercise is confirmed', async () => {
    await seedActiveSession([PRESS.id, ROW.id]);
    await seedSet('se1', ROW.id, 0);
    render(<App />);

    await chooseRemove();
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: sessionCopy.dialogs.remove.confirm }),
    );

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(await db.sessionExercises.get('se1')).toBeUndefined();
    expect(await db.sets.count()).toBe(0);
  });
});

describe('Count as bodyweight (EXER-04)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([PRESS, ROW]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  async function seedHeavySet() {
    await db.sets.put({
      id: 'set-heavy',
      sessionId: 'live',
      sessionExerciseId: 'se0',
      exerciseId: PRESS.id,
      index: 0,
      weightCentikg: 2000,
      reps: 10,
      rirHalves: 2,
      kind: 'normal',
      loggedAt: Date.now() - 1000,
    });
  }

  it('marks the exercise as bodyweight, updates every figure and announces it, then restores it', async () => {
    await seedActiveSession([PRESS.id]);
    await seedHeavySet();
    render(<App />);

    expect(await screen.findByText('20')).toBeTruthy();
    await openExerciseMenu();
    const item = await screen.findByRole('menuitemcheckbox', {
      name: sessionCopy.card.countAsBodyweight,
    });
    expect(item.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(item);

    expect(await screen.findByText('BW+20')).toBeTruthy();
    expect((await db.exercises.get(PRESS.id))?.loadType).toBe('bodyweight');
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('history-edit');
    expect(screen.getByText(sessionCopy.card.loadTypeAnnounce('Test Press', true))).toBeTruthy();
    expect(sessionCopy.card.loadTypeAnnounce('Test Press', true)).toBe(
      'Test Press counts as bodyweight.',
    );

    await openExerciseMenu();
    const checked = await screen.findByRole('menuitemcheckbox', {
      name: sessionCopy.card.countAsBodyweight,
    });
    expect(checked.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(checked);

    expect(await screen.findByText('20')).toBeTruthy();
    expect((await db.exercises.get(PRESS.id))?.loadType).toBe('external');
    expect(requestBackup).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Test Press counts as external load.')).toBeTruthy();
  });

  /** Makes only the load-type transaction (rw on the exercises table) fail or find no row. */
  function breakLoadTypeTransaction(outcome: 'reject' | 'not_found') {
    const original = db.transaction.bind(db) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(db, 'transaction').mockImplementation(((...args: unknown[]) => {
      const isLoadType = args[0] === 'rw' && args[1] === db.exercises && args.length === 3;
      if (!isLoadType) return original(...args);
      return outcome === 'reject' ? Promise.reject(new Error('x')) : Promise.resolve('not_found');
    }) as unknown as typeof db.transaction);
  }

  it.each(['reject', 'not_found'] as const)(
    'shows a failure line and keeps the load type when the change ends as %s (IN-01)',
    async (outcome) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await seedActiveSession([PRESS.id]);
      render(<App />);
      await openExerciseMenu();
      const item = await screen.findByRole('menuitemcheckbox', {
        name: sessionCopy.card.countAsBodyweight,
      });
      breakLoadTypeTransaction(outcome);
      fireEvent.click(item);

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(sessionCopy.card.loadTypeFailed);
      expect(sessionCopy.card.loadTypeFailed).toBe('Load type was not changed. Try again.');
      expect((await db.exercises.get(PRESS.id))?.loadType).toBe('external');
      expect(requestBackup).not.toHaveBeenCalled();
    },
  );

  it('closes the Exercise menu with Back and changes nothing', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    await openExerciseMenu();
    await screen.findByRole('menuitemcheckbox', { name: sessionCopy.card.countAsBodyweight });
    act(() => {
      expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');
    });

    await waitFor(() => expect(screen.queryByRole('menuitemcheckbox')).toBeNull());
    expect((await db.exercises.get(PRESS.id))?.loadType).toBe('external');
    expect(requestBackup).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/session');
  });
});

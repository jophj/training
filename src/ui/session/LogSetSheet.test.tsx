// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { App } from '../App';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

// happy-dom has no scrolling: a wheel never moves, so readSettled resolves at once with the
// position the prefill set.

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

async function seedActiveSession() {
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: Date.now(),
    endedAt: null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
}

async function openSheet(n: number) {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.logSet(n) }));
  return screen.findByRole('dialog');
}

describe('Log-a-set sheet (LOG-01, SESS-10)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    await seedActiveSession();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('opens with the exercise and set number in the title and the three wheels', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    expect(within(dialog).getByRole('heading', { name: 'Test Press · Set 1' })).toBeTruthy();
    for (const name of Object.values(loggingCopy.wheelNames)) {
      expect(within(dialog).getByRole('spinbutton', { name })).toBeTruthy();
    }
    expect(within(dialog).getByText(loggingCopy.hintSwipe)).toBeTruthy();
    expect(within(dialog).getByText(loggingCopy.hintRir)).toBeTruthy();
    expect(within(dialog).getByRole('radio', { name: loggingCopy.kinds.normal })).toBeTruthy();
  });

  it('writes one set, shows it in the card and offers the next set number', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const sets = await db.sets.toArray();
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({
      sessionId: 'live',
      sessionExerciseId: 'se0',
      exerciseId: PRESS.id,
      index: 0,
      kind: 'normal',
    });
    expect(await screen.findByRole('button', { name: sessionCopy.card.logSet(2) })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('img', { name: sessionCopy.card.logged })).toBeTruthy();
  });

  it('announces the logged set in a polite live region', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const region = document.querySelector('[aria-live="polite"]');
    expect(region?.textContent?.startsWith('Set 1 logged: ')).toBe(true);
  });

  it('writes nothing when Cancel is pressed', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    fireEvent.click(within(dialog).getByRole('button', { name: loggingCopy.cancel }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.count()).toBe(0);
    expect(screen.getByRole('button', { name: sessionCopy.card.logSet(1) })).toBeTruthy();
  });

  it('writes nothing when Escape is pressed', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    fireEvent.keyDown(dialog, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.count()).toBe(0);
  });

  it('leaves one row when Log is tapped twice at once', async () => {
    render(<App />);
    const dialog = await openSheet(1);
    const log = within(dialog).getByRole('button', { name: /^Log / });

    fireEvent.click(log);
    fireEvent.click(log);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await db.sets.count()).toBe(1);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('keeps the sheet open and says so when the write fails', async () => {
    render(<App />);
    const dialog = await openSheet(1);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sets, 'add').mockRejectedValue(new Error('disk full'));

    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));

    expect(await screen.findByText(loggingCopy.failed)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(await db.sets.count()).toBe(0);
    expect(warn).toHaveBeenCalledWith('Set could not be saved:', 'Error');
  });
});

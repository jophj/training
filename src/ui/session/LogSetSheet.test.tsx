// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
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
  const dialog = await screen.findByRole('dialog');
  // The wheels mount once the prefill has been read.
  await within(dialog).findByRole('spinbutton', { name: loggingCopy.wheelNames.kg });
  return dialog;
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

function setRow(
  id: string,
  sessionId: string,
  sessionExerciseId: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId,
    exerciseId: PRESS.id,
    index,
    kind: 'normal',
    loggedAt,
    ...values,
  };
}

async function seedFinishedSession() {
  await db.sessions.put({
    id: 'past',
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1000,
    endedAt: 9000,
    localDate: '2026-11-30',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  });
  await db.sessionExercises.put({
    id: 'pse0',
    sessionId: 'past',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await db.sets.bulkPut([
    setRow('p0', 'past', 'pse0', 0, { weightCentikg: 6250, reps: 6, rirHalves: 2 }, 2000),
    setRow('p1', 'past', 'pse0', 1, { weightCentikg: 7000, reps: 5, rirHalves: 1 }, 3000),
  ]);
}

function wheelValue(dialog: HTMLElement, name: string): string | null {
  return within(dialog).getByRole('spinbutton', { name }).getAttribute('aria-valuenow');
}

describe('Log-a-set sheet prefill (LOG-02, LOG-03)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    await seedActiveSession();
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('opens on the equipment default and says there is no history', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    expect(await within(dialog).findByText(loggingCopy.sheet.prefillDefault)).toBeTruthy();
    expect(wheelValue(dialog, loggingCopy.wheelNames.kg)).toBe('20');
    expect(wheelValue(dialog, loggingCopy.wheelNames.reps)).toBe('8');
    expect(wheelValue(dialog, loggingCopy.wheelNames.rir)).toBe('2');
    expect(within(dialog).getByRole('button', { name: 'Log 20 × 8 · RIR 2' })).toBeTruthy();
  });

  it('opens on the same set number of the last finished session and names it', async () => {
    await seedFinishedSession();
    render(<App />);
    const dialog = await openSheet(1);

    expect(
      await within(dialog).findByText(loggingCopy.sheet.prefillLastTime(1, '62.5', 6, '1')),
    ).toBeTruthy();
    expect(wheelValue(dialog, loggingCopy.wheelNames.kg)).toBe('62.5');
    expect(wheelValue(dialog, loggingCopy.wheelNames.reps)).toBe('6');
    expect(wheelValue(dialog, loggingCopy.wheelNames.rir)).toBe('1');
  });

  it('logs the prefilled values when no wheel is touched', async () => {
    await seedFinishedSession();
    render(<App />);
    const dialog = await openSheet(1);
    await within(dialog).findByText(loggingCopy.sheet.prefillLastTime(1, '62.5', 6, '1'));

    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [written] = await db.sets.where('sessionId').equals('live').toArray();
    expect(written?.weightCentikg).toBe(6250);
    expect(written?.reps).toBe(6);
    expect(written?.rirHalves).toBe(2);
  });

  it('opens on the previous set of this session and its type when there is no history', async () => {
    await db.sets.put(
      setRow(
        'l0',
        'live',
        'se0',
        0,
        { weightCentikg: 4000, reps: 12, rirHalves: 5, kind: 'warmup' },
        Date.now(),
      ),
    );
    render(<App />);
    const dialog = await openSheet(2);

    expect(
      await within(dialog).findByText(loggingCopy.sheet.prefillPrevious('40', 12, '2.5')),
    ).toBeTruthy();
    expect(wheelValue(dialog, loggingCopy.wheelNames.kg)).toBe('40');
    expect(
      (within(dialog).getByRole('radio', { name: loggingCopy.kinds.warmup }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it('starts the first set of an exercise as Normal', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    expect(
      (within(dialog).getByRole('radio', { name: loggingCopy.kinds.normal }) as HTMLInputElement)
        .checked,
    ).toBe(true);
  });

  it('stores the chosen set type', async () => {
    render(<App />);
    const dialog = await openSheet(1);

    const drop = within(dialog).getByRole('radio', { name: loggingCopy.kinds.drop });
    act(() => drop.click());
    // The set type control updates its value on a later tick.
    await waitFor(() =>
      expect(drop.closest('[data-part="item"]')?.getAttribute('data-state')).toBe('checked'),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [written] = await db.sets.toArray();
    expect(written?.kind).toBe('drop');
    expect(await screen.findByText(sessionCopy.card.tags.drop)).toBeTruthy();
  });
});

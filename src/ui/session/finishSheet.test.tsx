// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type Template } from '../../db/schema';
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

const MINUTE = 60_000;
const STARTED_AT = Date.now() - 50 * MINUTE;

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

type SeedCard = { slotId: string | null; exerciseId: string; sets: number };

/** The 'Push' workout, plus an active session from it with the given cards in order. */
async function seedSession(options: {
  slots: { slotId: string; exerciseId: string }[];
  cards: SeedCard[];
  names?: Record<string, string>;
  templateUpdatedAt?: number;
  skipTemplate?: boolean;
  improvised?: boolean;
}) {
  const names = { A: 'Alpha Press', B: 'Beta Row', C: 'Gamma Curl', ...options.names };
  await db.exercises.bulkPut(Object.entries(names).map(([id, name]) => exercise(id, name)));
  const template: Template = {
    id: 'tpl',
    name: 'Push',
    label: 'Push',
    labelKey: 'push',
    slots: options.slots,
    createdAt: 1_000,
    updatedAt: options.templateUpdatedAt ?? 2_000,
  };
  if (!options.skipTemplate) await db.templates.put(template);
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: STARTED_AT,
    endedAt: null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: options.improvised ? null : 'tpl',
    baseSlots: options.improvised ? null : options.slots,
    baseTemplateUpdatedAt: options.improvised ? null : template.updatedAt,
    durationSeconds: null,
  };
  await db.sessions.put(session);
  let time = STARTED_AT + 10 * MINUTE;
  for (const [order, card] of options.cards.entries()) {
    const id = `se${order}`;
    await db.sessionExercises.put({
      id,
      sessionId: 'live',
      exerciseId: card.exerciseId,
      order,
      slotId: card.slotId,
      swappedFromExerciseId: null,
    });
    for (let index = 0; index < card.sets; index += 1) {
      await db.sets.put({
        id: `${id}-set${index}`,
        sessionId: 'live',
        sessionExerciseId: id,
        exerciseId: card.exerciseId,
        index,
        weightCentikg: 8000,
        reps: 8,
        rirHalves: 2,
        kind: 'normal',
        loggedAt: time,
      });
      time += MINUTE;
    }
  }
}

const THREE_SLOTS = [
  { slotId: 's1', exerciseId: 'A' },
  { slotId: 's2', exerciseId: 'B' },
  { slotId: 's3', exerciseId: 'C' },
];

/** Push with B removed: cards s1:A and s3:C, one set each. */
const REMOVED_B: SeedCard[] = [
  { slotId: 's1', exerciseId: 'A', sets: 1 },
  { slotId: 's3', exerciseId: 'C', sets: 1 },
];

/** Taps Finish and waits for the sheet (the offered changes come from a live query). */
async function openSheet(workout = 'Push') {
  const finish = await screen.findByRole('button', { name: sessionCopy.header.finish });
  // In use the offered changes have long been read when Finish is tapped. Wait for the same here,
  // so the plain dialog does not open first and hand over to the sheet.
  await new Promise((resolve) => setTimeout(resolve, 150));
  fireEvent.click(finish);
  const heading = await screen.findByText(sessionCopy.finishSheet.updateHeading(workout));
  // The plain dialog may still be leaving when the sheet takes over, so pick the sheet by content.
  const sheet = heading.closest<HTMLElement>('[role="dialog"]');
  if (!sheet) throw new Error('The Finish sheet is not a dialog.');
  return sheet;
}

function boot() {
  window.location.hash = '#/session';
  return bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
}

describe('Finish sheet: switching a change on (SESS-13)', () => {
  beforeEach(async () => {
    await boot();
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('offers Remove B switched off and removes B from the workout when it is switched on', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B });
    const before = await db.templates.get('tpl');
    render(<App />);

    const sheet = await openSheet();
    expect(within(sheet).getByText(sessionCopy.dialogs.finish.title)).toBeTruthy();
    const removeB = within(sheet).getByRole('checkbox', {
      name: sessionCopy.finishSheet.removed('Beta Row'),
    }) as HTMLInputElement;
    expect(removeB.checked).toBe(false);

    fireEvent.click(removeB);
    await waitFor(() => expect(removeB.checked).toBe(true));
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    const after = await db.templates.get('tpl');
    expect(after?.slots.map((slot) => `${slot.slotId}:${slot.exerciseId}`)).toEqual([
      's1:A',
      's3:C',
    ]);
    expect(after?.updatedAt).toBeGreaterThan(before?.updatedAt ?? Number.POSITIVE_INFINITY);
    expect((await db.sessions.get('live'))?.status).toBe('finished');
  });

  it('leaves the workout row untouched when the switch stays off', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B });
    const before = await db.templates.get('tpl');
    render(<App />);

    const sheet = await openSheet();
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect(await db.templates.get('tpl')).toEqual(before);
    expect((await db.sessions.get('live'))?.status).toBe('finished');
  });
});

/** Removal, swap, addition and order change at once: four offered changes. */
const FOUR_CHANGES: SeedCard[] = [
  { slotId: 's3', exerciseId: 'C', sets: 1 },
  { slotId: 's1', exerciseId: 'X', sets: 1 },
  { slotId: null, exerciseId: 'N', sets: 1 },
];
const FOUR_NAMES = { X: 'Xi Fly', N: 'Nu Dip' };

function switchByName(sheet: HTMLElement, name: string): HTMLInputElement {
  return within(sheet).getByRole('checkbox', { name }) as HTMLInputElement;
}

describe('Finish sheet states', () => {
  beforeEach(async () => {
    await boot();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists removal, swap, addition and order rows in that order with the exact labels, all off', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: FOUR_CHANGES, names: FOUR_NAMES });
    render(<App />);

    const sheet = await openSheet();
    const boxes = within(sheet).getAllByRole('checkbox');
    const labels = boxes.map((box) => {
      const id = box.getAttribute('aria-labelledby');
      return id ? document.getElementById(id)?.textContent : null;
    });
    expect(labels).toEqual([
      sessionCopy.finishSheet.removed('Beta Row'),
      sessionCopy.finishSheet.swapped('Alpha Press', 'Xi Fly'),
      sessionCopy.finishSheet.added('Nu Dip'),
      sessionCopy.finishSheet.reordered,
    ]);
    for (const box of boxes) {
      expect((box as HTMLInputElement).checked).toBe(false);
    }
    expect(within(sheet).getByText(sessionCopy.finishSheet.helper('Push'))).toBeTruthy();
    expect(within(sheet).getByText(sessionCopy.dialogs.finish.body(3, 12))).toBeTruthy();
  });

  it('states the effect of the switches in a polite live count line', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: FOUR_CHANGES, names: FOUR_NAMES });
    render(<App />);

    const sheet = await openSheet();
    const none = within(sheet).getByText(sessionCopy.finishSheet.countNone('Push'));
    expect(none.getAttribute('aria-live')).toBe('polite');

    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')));
    const some = await within(sheet).findByText(sessionCopy.finishSheet.countSome(1, 4, 'Push'));
    expect(some.getAttribute('aria-live')).toBe('polite');

    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.reordered));
    await within(sheet).findByText(sessionCopy.finishSheet.countSome(2, 4, 'Push'));

    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.reordered));
    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')));
    await within(sheet).findByText(sessionCopy.finishSheet.countNone('Push'));
  });

  it('counts only the switched-on changes that will be saved', async () => {
    // B and A traded places: each swap alone would list one exercise twice.
    await seedSession({
      slots: THREE_SLOTS,
      cards: [
        { slotId: 's1', exerciseId: 'B', sets: 1 },
        { slotId: 's2', exerciseId: 'A', sets: 1 },
        { slotId: 's3', exerciseId: 'C', sets: 1 },
      ],
    });
    render(<App />);

    const sheet = await openSheet();
    const first = sessionCopy.finishSheet.swapped('Alpha Press', 'Beta Row');
    const second = sessionCopy.finishSheet.swapped('Beta Row', 'Alpha Press');

    fireEvent.click(switchByName(sheet, first));
    await waitFor(() => expect(switchByName(sheet, first).checked).toBe(true));
    expect(within(sheet).getByText(sessionCopy.finishSheet.countNone('Push'))).toBeTruthy();

    fireEvent.click(switchByName(sheet, second));
    await within(sheet).findByText(sessionCopy.finishSheet.countSome(2, 2, 'Push'));
  });

  it('closes on Keep logging without writing and keeps the switches for the next open', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B });
    const before = await db.templates.get('tpl');
    render(<App />);

    let sheet = await openSheet();
    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')));
    await waitFor(() =>
      expect(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')).checked).toBe(true),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.keep }));

    await waitFor(() =>
      expect(screen.queryByText(sessionCopy.finishSheet.updateHeading('Push'))).toBeNull(),
    );
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect(await db.templates.get('tpl')).toEqual(before);
    expect(window.location.hash).toBe('#/session');

    sheet = await openSheet();
    expect(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')).checked).toBe(true);
    expect(within(sheet).getByText(sessionCopy.finishSheet.countSome(1, 1, 'Push'))).toBeTruthy();
  });

  it('closes on Back without writing, then the next Back minimises', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B });
    const before = await db.templates.get('tpl');
    render(<App />);

    await openSheet();
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('closed');

    await waitFor(() =>
      expect(screen.queryByText(sessionCopy.finishSheet.updateHeading('Push'))).toBeNull(),
    );
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect(await db.templates.get('tpl')).toEqual(before);
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('minimize');
  });

  it('shows the failure line above the footer and keeps the switches when the finish is rejected', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B });
    const before = await db.templates.get('tpl');
    // Only the write that marks the session finished is rejected; other updates run for real.
    const realUpdate = db.sessions.update.bind(db.sessions);
    let rejectFinish = true;
    const update = vi.spyOn(db.sessions, 'update').mockImplementation(((
      key: unknown,
      changes: unknown,
    ) => {
      if (rejectFinish && (changes as { status?: string }).status === 'finished') {
        return Promise.reject(new Error('write failed'));
      }
      return realUpdate(key as never, changes as never);
    }) as typeof db.sessions.update);
    render(<App />);

    const sheet = await openSheet();
    fireEvent.click(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')));
    await waitFor(() =>
      expect(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')).checked).toBe(true),
    );
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );

    const alert = await within(sheet).findByRole('alert');
    expect(alert.textContent).toBe(sessionCopy.finishSheet.failed);
    expect(update).toHaveBeenCalledTimes(1);
    expect(switchByName(sheet, sessionCopy.finishSheet.removed('Beta Row')).checked).toBe(true);
    expect(window.location.hash).toBe('#/session');
    expect((await db.sessions.get('live'))?.status).toBe('active');
    expect(await db.templates.get('tpl')).toEqual(before);

    // The next try goes through with the same switches.
    rejectFinish = false;
    fireEvent.click(
      within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.confirm }),
    );
    await waitFor(() => expect(window.location.hash).toBe('#/history/live'));
    expect((await db.templates.get('tpl'))?.slots).toHaveLength(2);
  });

  it('keeps the title and footer outside the scrolling body', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: FOUR_CHANGES, names: FOUR_NAMES });
    render(<App />);

    const sheet = await openSheet();
    const body = sheet.querySelector<HTMLElement>('.chakra-drawer__body');
    const header = sheet.querySelector<HTMLElement>('.chakra-drawer__header');
    const footer = sheet.querySelector<HTMLElement>('.chakra-drawer__footer');
    if (!body || !header || !footer) throw new Error('Sheet parts are missing.');
    expect(getComputedStyle(body).overflowY).toBe('auto');
    expect(getComputedStyle(header).flexShrink).toBe('0');
    expect(getComputedStyle(footer).flexShrink).toBe('0');
    expect(getComputedStyle(sheet).maxHeight).toBe('85dvh');
    expect(body.contains(within(sheet).getAllByRole('checkbox')[0] ?? null)).toBe(true);
    const confirm = within(sheet).getByRole('button', { name: sessionCopy.dialogs.finish.confirm });
    expect(footer.contains(confirm)).toBe(true);
    expect(body.contains(confirm)).toBe(false);
  });

  it('wraps two 40-character names beside a top-aligned switch', async () => {
    const oldName = 'Old exercise name that is forty chars ok';
    const newName = 'New exercise name that is forty chars ok';
    expect(oldName).toHaveLength(40);
    expect(newName).toHaveLength(40);
    await seedSession({
      slots: THREE_SLOTS,
      cards: [
        { slotId: 's1', exerciseId: 'X', sets: 1 },
        { slotId: 's2', exerciseId: 'B', sets: 1 },
        { slotId: 's3', exerciseId: 'C', sets: 1 },
      ],
      names: { A: oldName, X: newName },
    });
    render(<App />);

    const sheet = await openSheet();
    const box = switchByName(sheet, sessionCopy.finishSheet.swapped(oldName, newName));
    const labelId = box.getAttribute('aria-labelledby');
    const label = labelId ? document.getElementById(labelId) : null;
    if (!label) throw new Error('Swap row label is missing.');
    const labelStyle = getComputedStyle(label);
    expect(labelStyle.whiteSpace).not.toBe('nowrap');
    expect(labelStyle.textOverflow).not.toBe('ellipsis');
    expect(labelStyle.overflowWrap).toBe('anywhere');
    const row = label.parentElement;
    if (!row) throw new Error('Swap row is missing.');
    expect(getComputedStyle(row).alignItems).toBe('flex-start');
  });
});

describe('Finish without offered changes keeps the Phase 2 dialog', () => {
  beforeEach(async () => {
    await boot();
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  async function expectPlainDialog() {
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(sessionCopy.dialogs.finish.title)).toBeTruthy();
    // Give the live query time to answer: it must still offer no sheet.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText(sessionCopy.finishSheet.updateHeading('Push'))).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  }

  it('for an improvised session', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B, improvised: true });
    render(<App />);
    await expectPlainDialog();
  });

  it('when the saved workout was deleted', async () => {
    await seedSession({ slots: THREE_SLOTS, cards: REMOVED_B, skipTemplate: true });
    render(<App />);
    await expectPlainDialog();
  });

  it('when nothing differs from the saved workout', async () => {
    await seedSession({
      slots: THREE_SLOTS,
      cards: [
        { slotId: 's1', exerciseId: 'A', sets: 1 },
        { slotId: 's2', exerciseId: 'B', sets: 1 },
        { slotId: 's3', exerciseId: 'C', sets: 0 },
      ],
    });
    render(<App />);
    await expectPlainDialog();
  });

  it('asks to discard a session with no sets, even when it differs from the workout', async () => {
    await seedSession({
      slots: THREE_SLOTS,
      cards: [
        { slotId: 's1', exerciseId: 'A', sets: 0 },
        { slotId: 's3', exerciseId: 'C', sets: 0 },
      ],
    });
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(sessionCopy.dialogs.finishEmpty.title)).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText(sessionCopy.finishSheet.updateHeading('Push'))).toBeNull();
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type Template } from '../../db/schema';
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
    sourceTemplateId: 'tpl',
    baseSlots: options.slots,
    baseTemplateUpdatedAt: template.updatedAt,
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
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.finish }));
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

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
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

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect(await db.templates.get('tpl')).toEqual(before);
    expect((await db.sessions.get('live'))?.status).toBe('finished');
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startFromTemplate } from '../../app/commands/startFromTemplate';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry, type Template } from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { exerciseCount, workoutsCopy } from '../copy/workouts';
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

vi.mock('../../app/commands/startFromTemplate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../app/commands/startFromTemplate')>();
  return { ...actual, startFromTemplate: vi.fn(actual.startFromTemplate) };
});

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
      durationSeconds: null,
    });
    const cards = (await db.sessionExercises.toArray()).sort((x, y) => x.order - y.order);
    expect(cards.map((card) => [card.exerciseId, card.slotId])).toEqual([
      [A.id, 'slot-a'],
      [B.id, 'slot-b'],
      [C.id, 'slot-c'],
    ]);
  });
});

function finishedSession(
  id: string,
  label: string,
  localDate: string,
  startedAt: number,
  sourceTemplateId: string | null = null,
): Session {
  return {
    id,
    label,
    labelKey: label.toLowerCase(),
    status: 'finished',
    startedAt,
    endedAt: startedAt + 3_600_000,
    localDate,
    timezone: 'UTC',
    sourceTemplateId,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

/** Sets for one session on exercise A: each pair is [kg, reps]. */
function setsFor(
  sessionId: string,
  pairs: readonly (readonly [number, number])[],
  kind = 'normal',
) {
  return pairs.map(
    ([kg, reps], index): SetEntry => ({
      id: `${sessionId}-set-${index}`,
      sessionId,
      sessionExerciseId: `${sessionId}-card`,
      exerciseId: A.id,
      index,
      weightCentikg: kg * 100,
      reps,
      rirHalves: 2,
      kind: kind as SetEntry['kind'],
      loggedAt: 1_000 + index,
    }),
  );
}

// 5 x 100 kg x 10, 3 x 70 kg x 10, 1 x 75 kg x 10: 7,850 kg.
const PUSH_PAIRS: (readonly [number, number])[] = [
  [100, 10],
  [100, 10],
  [100, 10],
  [100, 10],
  [100, 10],
  [70, 10],
  [70, 10],
  [70, 10],
  [75, 10],
];

describe('Saved row meta and the Start pill states (SESS-04, SESS-03)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 5, 18, 42).getTime());
    await db.exercises.bulkPut([A, B, C]);
    await db.templates.put(PUSH);
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 5, 12, 0) });
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the last finished date and volume, skipping a newer warm-up-only session', async () => {
    await db.sessions.bulkPut([
      finishedSession('old', 'push', '2026-11-30', 1_000_000),
      finishedSession('warm', 'Push', '2026-12-03', 2_000_000),
    ]);
    await db.sets.bulkPut([
      ...setsFor('old', PUSH_PAIRS),
      ...setsFor('warm', [[40, 10]], 'warmup'),
    ]);
    render(<App />);

    expect(
      await screen.findByText('3 exercises \u00b7 last Mon 30 Nov \u00b7 7,850 kg'),
    ).toBeTruthy();
  });

  it('counts an improvised session with the same label key like one started from the workout', async () => {
    await db.sessions.bulkPut([
      // Older, started from the workout.
      finishedSession('from-tpl', 'Push', '2026-11-23', 1_000_000, PUSH.id),
      // Newer, improvised, same label key: this one decides.
      finishedSession('improv', 'push', '2026-11-30', 2_000_000, null),
      // Newest, started from the workout but relabelled: another label key, so it is ignored.
      finishedSession('relabelled', 'Pull', '2026-12-02', 3_000_000, PUSH.id),
    ]);
    await db.sets.bulkPut([
      ...setsFor('from-tpl', [[50, 10]]),
      ...setsFor('improv', PUSH_PAIRS),
      ...setsFor('relabelled', [[60, 10]]),
    ]);
    render(<App />);

    expect(
      await screen.findByText('3 exercises \u00b7 last Mon 30 Nov \u00b7 7,850 kg'),
    ).toBeTruthy();
  });

  it('says not done yet for a label with no finished session', async () => {
    await db.sessions.put(finishedSession('other', 'Pull', '2026-11-30', 1_000_000));
    await db.sets.bulkPut(setsFor('other', PUSH_PAIRS));
    render(<App />);

    expect(await screen.findByText('3 exercises \u00b7 not done yet')).toBeTruthy();
  });

  it('hides the Start pills while a session is active and keeps the rows as links', async () => {
    await db.sessions.put({
      ...finishedSession('live', 'Pull', '2026-12-05', Date.now()),
      status: 'active',
      endedAt: null,
    });
    render(<App />);

    expect(await screen.findByRole('button', { name: sessionCopy.train.resume })).toBeTruthy();
    expect(
      await screen.findByRole('link', { name: workoutsCopy.list.editLabel('Push') }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: workoutsCopy.list.startLabel('Push') })).toBeNull();
  });

  it('shows the failure under the list, stays on Train, and clears it on the next tap', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.sessions, 'add').mockRejectedValueOnce(new Error('boom'));
    render(<App />);

    const pill = await screen.findByRole('button', { name: workoutsCopy.list.startLabel('Push') });
    fireEvent.click(pill);
    // Disabled while the write is in flight.
    expect((pill as HTMLButtonElement).disabled).toBe(true);

    expect(await screen.findByText(sessionCopy.start.failed)).toBeTruthy();
    expect(window.location.hash).toBe('#/');
    expect(await db.sessions.count()).toBe(0);
    await waitFor(() => expect((pill as HTMLButtonElement).disabled).toBe(false));

    // The next tap works (the spy rejected once) and the line is gone with the screen.
    fireEvent.click(pill);
    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    expect(screen.queryByText(sessionCopy.start.failed)).toBeNull();
  });

  it('resumes the session when Start finds one already running instead of showing a failure (WR-03)', async () => {
    const actual = await vi.importActual<typeof import('../../app/commands/startFromTemplate')>(
      '../../app/commands/startFromTemplate',
    );
    // The session exists, but this tap is told it was already there (a second tab won the race).
    vi.mocked(startFromTemplate).mockImplementationOnce(async (database, templateId, now) => {
      const outcome = await actual.startFromTemplate(database, templateId, now);
      return outcome.kind === 'started'
        ? { kind: 'already_active', sessionId: outcome.sessionId }
        : outcome;
    });
    render(<App />);

    fireEvent.click(
      await screen.findByRole('button', { name: workoutsCopy.list.startLabel('Push') }),
    );

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    expect(screen.queryByText(sessionCopy.start.failed)).toBeNull();
    expect(await db.sessions.count()).toBe(1);
  });

  it('lets the meta wrap to two lines instead of one truncated line (360px)', async () => {
    render(<App />);

    const meta = await screen.findByText(`${exerciseCount(3)} \u00b7 not done yet`);
    const style = getComputedStyle(meta);
    // happy-dom has no layout and drops the vendor -webkit-line-clamp declaration, so only the
    // parts it keeps are asserted: the text may wrap (never nowrap) inside a clipped container.
    // The two-line result at 360px is checked on a device (04-MANUAL-TESTS).
    expect(style.whiteSpace).not.toBe('nowrap');
    expect(style.getPropertyValue('text-overflow')).not.toBe('ellipsis');
    expect(style.overflow).toBe('hidden');
    expect(meta.id).not.toBe('');
    const link = screen.getByRole('link', { name: workoutsCopy.list.editLabel('Push') });
    expect(link.getAttribute('aria-describedby')).toBe(meta.id);
  });
});

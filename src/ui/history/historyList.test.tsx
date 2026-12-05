// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import {
  db,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
} from '../../db/schema';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { shellCopy } from '../copy/shell';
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

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = new Date(2026, 11, 1, 18, 0).getTime();

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Pull',
    labelKey: 'pull',
    status: 'finished',
    startedAt: START,
    endedAt: START + 58 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function card(sessionId: string): SessionExercise {
  return {
    id: `${sessionId}-card`,
    sessionId,
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function setRow(sessionId: string, id: string, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-card`,
    exerciseId: PRESS.id,
    index: 0,
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: START + MINUTE,
    ...patch,
  };
}

/** A session with its card and `count` working sets of 60 kg x 8. */
async function seedSession(entry: Session, count: number, warmups = 0) {
  await db.sessions.put(entry);
  await db.sessionExercises.put(card(entry.id));
  const rows: SetEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    rows.push(setRow(entry.id, `${entry.id}-w${index}`, { index }));
  }
  for (let index = 0; index < warmups; index += 1) {
    rows.push(
      setRow(entry.id, `${entry.id}-u${index}`, {
        index: count + index,
        weightCentikg: 2000,
        reps: 10,
        kind: 'warmup',
      }),
    );
  }
  await db.sets.bulkPut(rows);
}

/**
 * The Pull session of 2026-12-01: 16 sets of 60 kg x 8 and one of 55 kg x 8 (8,120 kg), plus two
 * warm-ups that do not count.
 */
async function seedPull() {
  await seedSession(session('pull-1'), 16, 2);
  await db.sets.put(setRow('pull-1', 'pull-1-last', { index: 99, weightCentikg: 5500 }));
}

/** `count` finished sessions without sets, one minute apart: h000 is the oldest. */
async function seedFinished(count: number) {
  await db.sessions.bulkPut(
    Array.from({ length: count }, (_, index) =>
      session(`h${String(index).padStart(3, '0')}`, {
        startedAt: START + index * MINUTE,
        endedAt: START + index * MINUTE + 10 * MINUTE,
      }),
    ),
  );
}

function showMore(): HTMLElement | null {
  return screen.queryByRole('button', { name: historyCopy.list.showMore });
}

function navLink(name: string): HTMLElement {
  return within(screen.getByRole('navigation')).getByRole('link', { name });
}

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

/** The history rows: links into a session detail, in document order. */
function historyRows(): HTMLElement[] {
  return screen
    .getAllByRole('link')
    .filter((link) => /#\/history\/[^/]+$/.test(link.getAttribute('href') ?? ''));
}

describe('History list on the Workouts tab (HIST-01)', () => {
  beforeEach(async () => {
    window.location.hash = '#/history';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists finished sessions newest first with date, label and figures, never the active one', async () => {
    await seedPull();
    await seedSession(
      session('push-1', {
        label: 'Push',
        labelKey: 'push',
        startedAt: START - DAY,
        endedAt: START - DAY + 30 * MINUTE,
        localDate: '2026-11-30',
      }),
      5,
    );

    render(<App />);

    await waitFor(() => expect(historyRows()).toHaveLength(2), { timeout: 5000 });
    // The active session is added after the resume check ran, which would otherwise route to it.
    await seedSession(
      session('live-1', {
        label: 'Legs',
        labelKey: 'legs',
        status: 'active',
        endedAt: null,
        startedAt: START + DAY,
        localDate: '2026-12-02',
      }),
      3,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    expect(historyRows()).toHaveLength(2);
    const [first, second] = historyRows();
    expect(first?.textContent).toContain('Tue 1 Dec');
    expect(first?.textContent).toContain('Pull');
    expect(first?.textContent).toContain('8,120 kg · 17 sets · 58 min');
    expect(second?.textContent).toContain('Mon 30 Nov');
    expect(second?.textContent).toContain('Push');
    expect(second?.textContent).toContain('2,400 kg · 5 sets · 30 min');
    expect(screen.queryByText('Legs')).toBeNull();
  });

  it("shows 'Workout' for a finished unlabeled session", async () => {
    await seedSession(session('blank-1', { label: '', labelKey: '' }), 4);

    render(<App />);

    await waitFor(() => expect(historyRows()).toHaveLength(1), { timeout: 5000 });
    expect(historyRows()[0]?.textContent).toContain(sessionCopy.untitled);
  });

  it('opens the session detail from a row', async () => {
    await seedPull();
    render(<App />);
    await waitFor(() => expect(historyRows()).toHaveLength(1));

    const row = historyRows()[0];
    if (!row) throw new Error('History row missing');
    fireEvent.click(row);

    await waitFor(() => expect(window.location.hash).toBe('#/history/pull-1'));
    expect(within(document.body).queryByRole('radio', { name: 'History' })).toBeNull();
  });

  it('shows Show more sessions with 31 sessions and one tap lists all 31', async () => {
    await seedFinished(31);
    render(<App />);

    await waitFor(() => expect(historyRows()).toHaveLength(30), { timeout: 5000 });
    const button = showMore();
    if (!button) throw new Error('Show more missing');
    fireEvent.click(button);

    await waitFor(() => expect(historyRows()).toHaveLength(31));
    expect(showMore()).toBeNull();
  });

  it('shows no Show more button with exactly 30 sessions', async () => {
    await seedFinished(30);
    render(<App />);

    await waitFor(() => expect(historyRows()).toHaveLength(30), { timeout: 5000 });
    expect(showMore()).toBeNull();
  });

  it('adds 30 rows per tap and keeps focus on the button while it exists', async () => {
    await seedFinished(65);
    render(<App />);
    await waitFor(() => expect(historyRows()).toHaveLength(30), { timeout: 5000 });

    const button = showMore();
    if (!button) throw new Error('Show more missing');
    button.focus();
    fireEvent.click(button);

    await waitFor(() => expect(historyRows()).toHaveLength(60));
    expect(showMore()).toBe(button);
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);
    await waitFor(() => expect(historyRows()).toHaveLength(65));
    expect(showMore()).toBeNull();
  });

  it('shows the empty heading and body and no button with no finished sessions', async () => {
    render(<App />);

    expect(await screen.findByText(historyCopy.list.emptyHeading)).toBeTruthy();
    expect(screen.getByText(historyCopy.list.emptyBody)).toBeTruthy();
    expect(showMore()).toBeNull();
    expect(historyRows()).toHaveLength(0);
  });

  it('shows the error line when the history read fails', async () => {
    vi.spyOn(db.sessions, 'orderBy').mockImplementation(() => {
      throw new Error('read failed');
    });
    render(<App />);

    expect((await screen.findByRole('alert')).textContent).toBe(historyCopy.list.error);
    expect(showMore()).toBeNull();
  });

  it('marks Workouts as the current tab on #/history and Train as not current', async () => {
    render(<App />);

    await screen.findByText(historyCopy.list.emptyHeading);
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBe('page');
    expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBeNull();
    expect(navLink(shellCopy.nav.stats).getAttribute('aria-current')).toBeNull();
  });

  it('still marks Train as the current tab on an unknown route', async () => {
    window.location.hash = '#/unknown';
    render(<App />);

    await waitFor(() =>
      expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBe('page'),
    );
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBeNull();
  });
});

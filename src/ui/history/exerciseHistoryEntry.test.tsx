// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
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
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { shellCopy } from '../copy/shell';
import { statsCopy } from '../copy/stats';
import { exerciseHistoryPath } from '../stats/routes';
import { render } from '../test/render';

// The web is the default; the Back cases flip this to run as the Android app and capture the one
// hardware Back listener that BackButtonBridge installs.
type BackListener = (event: { canGoBack: boolean }) => void;
const mocks = vi.hoisted(() => ({ native: false, listeners: [] as BackListener[] }));

vi.mock('@capacitor/core', async (importActual) => {
  const actual = await importActual<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => mocks.native },
  };
});
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: async (event: string, listener: BackListener) => {
      // The session runtime also listens for appStateChange; only hardware Back is counted.
      if (event === 'backButton') mocks.listeners.push(listener);
      return { remove: async () => {} };
    },
    minimizeApp: async () => {},
    getInfo: async () => ({ version: '0.0.0', build: '0' }),
  },
}));

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'E Bench',
  nameKey: 'e bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const SQUAT: Exercise = {
  ...BENCH,
  id: 'test:squat',
  name: 'E Squat',
  nameKey: 'e squat',
  primaryMuscle: 'quadriceps',
};

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 18, 5);

function pushSession(): Session {
  return {
    id: 'push-1',
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: START,
    endedAt: START + 20 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function card(exercise: Exercise, order: number): SessionExercise {
  return {
    id: `push-1-${exercise.id}`,
    sessionId: 'push-1',
    exerciseId: exercise.id,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function entry(exercise: Exercise, index: number, reps: number, loggedAt: number): SetEntry {
  return {
    id: `push-1-${exercise.id}-s${index}`,
    sessionId: 'push-1',
    sessionExerciseId: `push-1-${exercise.id}`,
    exerciseId: exercise.id,
    index,
    kind: 'normal',
    loggedAt,
    weightCentikg: 8000,
    reps,
    rirHalves: 2,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
        db.settings.clear(),
      ]);
    },
  );
}

/** Push with 'E Bench' only: 12-rep sets, so no set is e1RM-eligible. */
async function seedBenchOnly() {
  await db.exercises.put(BENCH);
  await db.sessions.put(pushSession());
  await db.sessionExercises.put(card(BENCH, 0));
  await db.sets.bulkPut([
    entry(BENCH, 0, 12, START + 5 * MINUTE),
    entry(BENCH, 1, 12, START + 10 * MINUTE),
  ]);
}

/** Push with 'E Bench' then 'E Squat', two sets each. */
async function seedBenchAndSquat() {
  await seedBenchOnly();
  await db.exercises.put(SQUAT);
  await db.sessionExercises.put(card(SQUAT, 1));
  await db.sets.bulkPut([
    entry(SQUAT, 0, 5, START + 12 * MINUTE),
    entry(SQUAT, 1, 5, START + 15 * MINUTE),
  ]);
}

/** A live session holding 'E Bench'. */
async function seedLiveSession() {
  await db.exercises.put(BENCH);
  await db.sessions.put({
    ...pushSession(),
    id: 'live',
    status: 'active',
    endedAt: null,
    startedAt: Date.now(),
  });
  await db.sessionExercises.put({ ...card(BENCH, 0), id: 'live-bench', sessionId: 'live' });
}

async function installedListener(): Promise<BackListener> {
  await waitFor(() => expect(mocks.listeners).toHaveLength(1));
  const listener = mocks.listeners[0];
  if (!listener) throw new Error('Back listener missing');
  return listener;
}

/** The recap is the default; edit mode is one menu choice away (06-01, D-10). */
async function openEditMode() {
  fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: recapCopy.menu.editSession }));
  expect(await screen.findByRole('button', { name: recapCopy.doneEditing })).toBeTruthy();
  // The page menu is still closing here. Its items must be gone before a test opens a card menu.
  await waitFor(() => expect(screen.queryAllByRole('menuitem')).toHaveLength(0));
}

describe('Exercise history entry from the History detail (HIST-03)', () => {
  beforeEach(async () => {
    mocks.native = false;
    mocks.listeners.length = 0;
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(async () => {
    cleanup();
    mocks.native = false;
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists Exercise history first in the card menu and opens the exercise page', async () => {
    await seedBenchOnly();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.cardMenu }));
    const items = await screen.findAllByRole('menuitem');
    expect(items[0]?.textContent).toBe(historyCopy.menu.exerciseHistory);
    expect(items[1]?.textContent).toBe(historyCopy.detail.addSet);

    fireEvent.click(items[0] as HTMLElement);

    await waitFor(() => expect(window.location.hash).toBe(`#${exerciseHistoryPath(BENCH.id)}`));
    expect(window.location.hash).toBe(`#/exercises/${encodeURIComponent(BENCH.id)}`);
    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
  });

  it('puts the item on every card and each opens its own exercise', async () => {
    await seedBenchAndSquat();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    const menus = await screen.findAllByRole('button', { name: historyCopy.detail.cardMenu });
    expect(menus).toHaveLength(2);

    fireEvent.click(menus[1] as HTMLElement);
    const squatItems = await screen.findAllByRole('menuitem');
    expect(squatItems[0]?.textContent).toBe(historyCopy.menu.exerciseHistory);
    fireEvent.click(squatItems[0] as HTMLElement);
    await waitFor(() => expect(window.location.hash).toBe(`#${exerciseHistoryPath(SQUAT.id)}`));
    expect(await screen.findByRole('heading', { name: 'E Squat', level: 1 })).toBeTruthy();
  });

  it('opens the exercise of the first card from its own menu', async () => {
    await seedBenchAndSquat();
    window.location.hash = '#/history/push-1';
    render(<App />);
    await openEditMode();

    const menus = await screen.findAllByRole('button', { name: historyCopy.detail.cardMenu });
    fireEvent.click(menus[0] as HTMLElement);
    fireEvent.click((await screen.findAllByRole('menuitem'))[0] as HTMLElement);

    await waitFor(() => expect(window.location.hash).toBe(`#${exerciseHistoryPath(BENCH.id)}`));
    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
  });

  it('opens the exercise history from the recap link and returns to the recap (D-11)', async () => {
    await seedBenchOnly();
    window.location.hash = '#/history/push-1';
    render(<App />);

    fireEvent.click(
      await screen.findByRole('link', { name: statsCopy.e1rm.openHistory('E Bench') }),
    );

    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe(`#/exercises/${encodeURIComponent('test:bench')}`);
    // happy-dom does not replay hash history on back(), so back() performs the hash step the
    // browser would.
    vi.spyOn(window.history, 'back').mockImplementation(() => {
      window.location.hash = '#/history/push-1';
    });

    window.history.back();

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Set 1: 80 kg × 12, RIR 1' })).toBeTruthy();
    expect(window.location.hash).toBe('#/history/push-1');
  });

  it('does not add the item to the live session exercise menu', async () => {
    await seedLiveSession();
    window.location.hash = '#/session';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.menu }));
    await screen.findByRole('menuitem', { name: sessionCopy.card.remove });

    expect(screen.queryByRole('menuitem', { name: historyCopy.menu.exerciseHistory })).toBeNull();
    await db.sessions.delete('live');
  });
});

// The captured listener is what Android Back runs: it calls dispatchBack with the live route and
// canGoBack, then goes back in history or replaces the route with the fallback.
describe('Android Back on the exercise page (D-13)', () => {
  beforeEach(async () => {
    mocks.native = true;
    mocks.listeners.length = 0;
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(async () => {
    cleanup();
    mocks.native = false;
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('returns to the History detail it was opened from', async () => {
    await seedBenchOnly();
    window.location.hash = '#/history/push-1';
    // happy-dom does not replay hash history on back(), so back() performs the hash step the
    // browser would.
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {
      window.location.hash = '#/history/push-1';
    });
    render(<App />);
    await openEditMode();
    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.cardMenu }));
    fireEvent.click((await screen.findAllByRole('menuitem'))[0] as HTMLElement);
    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    const listener = await installedListener();

    await act(async () => {
      listener({ canGoBack: true });
    });

    expect(back).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/history/push-1');
  });

  it('replaces the route with Stats when the page was opened with no history', async () => {
    await seedBenchOnly();
    window.location.hash = `#${exerciseHistoryPath(BENCH.id)}`;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const replace = vi.spyOn(window.history, 'replaceState');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    const listener = await installedListener();

    await act(async () => {
      listener({ canGoBack: false });
    });

    await waitFor(() => expect(window.location.hash).toBe('#/stats'));
    expect(replace).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: shellCopy.stats.title })).toBeTruthy();
  });
});

// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startSession } from '../app/commands/startSession';
import { bootDatabase } from '../db/boot';
import { db } from '../db/schema';
import { App } from './App';
import { historyCopy } from './copy/history';
import { sessionCopy } from './copy/session';
import { settingsCopy } from './copy/settings';
import { shellCopy } from './copy/shell';
import { workoutsCopy } from './copy/workouts';
import { render } from './test/render';

// The web is the default; the Back-button tests below flip this to run as the Android app.
type BackListener = (event: { canGoBack: boolean }) => void;
const mocks = vi.hoisted(() => ({
  native: false,
  listeners: [] as BackListener[],
  minimizeApp: vi.fn().mockResolvedValue(undefined),
}));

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
      // Only the hardware Back listener is counted: the session runtime also listens for appStateChange.
      if (event === 'backButton') mocks.listeners.push(listener);
      return { remove: async () => {} };
    },
    minimizeApp: () => mocks.minimizeApp(),
    getInfo: async () => ({ version: '0.0.0', build: '0' }),
  },
}));

function navLink(name: string): HTMLElement {
  const nav = screen.getByRole('navigation');
  return within(nav).getByRole('link', { name });
}

describe('bottom-nav shell', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
    window.location.hash = '#/';
  });

  it('shows exactly three tabs with Train active and aria-current=page', () => {
    render(<App />);
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      shellCopy.nav.train,
      shellCopy.nav.workouts,
      shellCopy.nav.stats,
    ]);
    expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBe('page');
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBeNull();
    expect(navLink(shellCopy.nav.stats).getAttribute('aria-current')).toBeNull();
  });

  it('shows on Train the Improvise block and empty Saved workouts, with no placeholder or card', async () => {
    render(<App />);

    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
    const main = screen.getByRole('main');
    const eyebrow = within(main).getByRole('heading', { level: 1 }).previousElementSibling;
    expect(eyebrow?.textContent).toMatch(/^\w+ \d{1,2} \w{3}$/);
    expect(await within(main).findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(within(main).getByRole('heading', { name: workoutsCopy.list.heading })).toBeTruthy();
    expect(within(main).queryByRole('link', { name: /^Open last session/ })).toBeNull();
    expect(main.textContent).not.toContain('No sessions yet.');
  });

  it('opens Workouts from the nav with its title and the empty saved list', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.workouts));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.workouts.title })).toBeTruthy(),
    );
    expect(window.location.hash).toBe('#/workouts');
    expect(await screen.findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBe('page');
    expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBeNull();
  });

  it('opens Workouts on the Saved segment with the empty saved list and no Phase 1 line', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.workouts));

    expect(await screen.findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: workoutsCopy.segments.saved }).checked,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: workoutsCopy.segments.history }).checked,
    ).toBe(false);
    expect(screen.getByRole('radiogroup', { name: workoutsCopy.segments.label })).toBeTruthy();
    expect(screen.getByRole('main').textContent).not.toContain('No saved workouts yet.');
    expect('empty' in shellCopy.workouts).toBe(false);
  });

  it('switches Workouts to History with replace, so the tab adds one history entry', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.workouts));
    await screen.findByText(workoutsCopy.list.emptyHeading);
    const lengthOnSaved = window.history.length;

    fireEvent.click(screen.getByRole('radio', { name: workoutsCopy.segments.history }));

    expect(await screen.findByText(historyCopy.list.emptyHeading)).toBeTruthy();
    expect(window.location.hash).toBe('#/history');
    expect(window.history.length).toBe(lengthOnSaved);
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: workoutsCopy.segments.history }).checked,
    ).toBe(true);
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBe('page');

    fireEvent.click(screen.getByRole('radio', { name: workoutsCopy.segments.saved }));

    expect(await screen.findByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(window.location.hash).toBe('#/workouts');
    expect(window.history.length).toBe(lengthOnSaved);
  });

  it('opens Stats from the nav with its title and one empty line', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.stats));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.stats.title })).toBeTruthy(),
    );
    expect(window.location.hash).toBe('#/stats');
    expect(await screen.findByText(shellCopy.stats.empty)).toBeTruthy();
    expect(navLink(shellCopy.nav.stats).getAttribute('aria-current')).toBe('page');
  });

  it('shows a date eyebrow and exactly one empty-state line on Stats', async () => {
    render(<App />);

    fireEvent.click(navLink(shellCopy.nav.stats));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.nav.stats })).toBeTruthy(),
    );

    await screen.findByText(shellCopy.stats.empty);
    const main = screen.getByRole('main');
    const eyebrow = within(main).getByRole('heading', { level: 1 }).previousElementSibling;
    expect(eyebrow?.textContent).toMatch(/^\w+ \d{1,2} \w{3}$/);
    expect(within(main).getAllByText(shellCopy.stats.empty)).toHaveLength(1);
    expect(main.querySelectorAll('section')).toHaveLength(1);
  });

  it('opens Settings from the Train gear without the bottom nav', async () => {
    render(<App />);
    const gear = screen.getAllByLabelText(shellCopy.train.settingsLabel)[0];
    if (!gear) throw new Error('Gear link missing');
    fireEvent.click(gear);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it.each([
    ['#/workouts', shellCopy.workouts.title],
    ['#/history', shellCopy.workouts.title],
    ['#/stats', shellCopy.stats.title],
  ])('opens Settings from the %s gear and returns there', async (hash, title) => {
    window.location.hash = hash;
    // happy-dom does not replay hash history on back(), so back() performs the hash step.
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {
      window.location.hash = hash;
    });
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: shellCopy.train.settingsLabel }));
    await screen.findByRole('heading', { name: settingsCopy.title });

    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: settingsCopy.backLabel }));
    });

    await screen.findByRole('heading', { name: title, level: 1 });
    expect(window.location.hash).toBe(hash);
    back.mockRestore();
  });

  it('shows Settings without the nav when opened directly at #/settings', async () => {
    window.location.hash = '#/settings';
    render(<App />);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows /session without the nav, like Settings (PLAT-03 full-screen route)', async () => {
    await db.exercises.put({
      id: 'test:shell-press',
      name: 'Shell Press',
      nameKey: 'shell press',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    try {
      const outcome = await startSession(db, { label: 'Push', exerciseId: 'test:shell-press' });
      expect(outcome.kind).toBe('started');
      window.location.hash = '#/session';
      render(<App />);

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Push', level: 1 })).toBeTruthy(),
      );
      expect(screen.queryByRole('navigation')).toBeNull();
    } finally {
      cleanup();
      await db.transaction('rw', [db.sessions, db.sessionExercises, db.exercises], async () => {
        await Promise.all([
          db.sessions.clear(),
          db.sessionExercises.clear(),
          db.exercises.delete('test:shell-press'),
        ]);
      });
    }
  });

  it('returns from Settings to Train with the nav through the back link', async () => {
    window.location.hash = '#/settings';
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );

    const back = screen.getAllByLabelText(settingsCopy.backLabel)[0];
    if (!back) throw new Error('Back link missing');
    await act(async () => {
      fireEvent.click(back);
    });

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.train.title })).toBeTruthy(),
    );
    expect(['#/', '']).toContain(window.location.hash);
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links).toHaveLength(3);
  });
});

describe('Android hardware Back (PLAT-03)', () => {
  beforeEach(async () => {
    mocks.native = true;
    mocks.listeners.length = 0;
    mocks.minimizeApp.mockClear();
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
    mocks.native = false;
    window.location.hash = '#/';
    vi.restoreAllMocks();
  });

  async function installedListener(): Promise<BackListener> {
    await waitFor(() => expect(mocks.listeners).toHaveLength(1));
    const listener = mocks.listeners[0];
    if (!listener) throw new Error('Back listener missing');
    return listener;
  }

  it('returns from Settings to Train', async () => {
    window.location.hash = '#/settings';
    // happy-dom does not replay hash history on back(), so back() performs the hash step the
    // browser would.
    vi.spyOn(window.history, 'back').mockImplementation(() => {
      window.location.hash = '#/';
    });
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    const listener = await installedListener();

    await act(async () => {
      listener({ canGoBack: true });
    });

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.train.title })).toBeTruthy(),
    );
    expect(mocks.minimizeApp).not.toHaveBeenCalled();
  });

  it('minimises from Train when there is no history', async () => {
    render(<App />);
    const listener = await installedListener();

    await act(async () => {
      listener({ canGoBack: false });
    });

    expect(mocks.minimizeApp).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: shellCopy.train.title })).toBeTruthy();
  });

  it('installs the listener once across route changes', async () => {
    render(<App />);
    await installedListener();

    fireEvent.click(navLink(shellCopy.nav.workouts));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.workouts.title })).toBeTruthy(),
    );

    expect(mocks.listeners).toHaveLength(1);
  });
});

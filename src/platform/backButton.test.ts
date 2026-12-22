// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.fn();
const addListener = vi.fn();
const minimizeApp = vi.fn().mockResolvedValue(undefined);

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => isNativePlatform() } }));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (event: string, handler: unknown) => addListener(event, handler),
    minimizeApp: () => minimizeApp(),
  },
}));

import { backFallback, dispatchBack, installBackButton, pushBackHandler } from './backButton';

describe('backFallback', () => {
  it('maps a history detail to the history list', () => {
    expect(backFallback('/history/abc')).toBe('/history');
  });

  it('maps the workout editor routes to the saved list', () => {
    expect(backFallback('/workouts/new')).toBe('/workouts');
    expect(backFallback('/workouts/abc')).toBe('/workouts');
  });

  it('maps an exercise history page to the stats tab', () => {
    expect(backFallback('/exercises/abc')).toBe('/stats');
    expect(backFallback('/exercises/bundled%3ABench')).toBe('/stats');
  });

  it('maps the custom exercises list to settings', () => {
    expect(backFallback('/settings/exercises')).toBe('/settings');
  });

  it('has no fallback for the tab roots, the live session or settings', () => {
    for (const path of ['/workouts', '/history', '/', '/session', '/settings', '/stats']) {
      expect(backFallback(path)).toBeNull();
    }
  });

  it('never returns an arbitrary path: unknown or deeper paths have no fallback', () => {
    for (const path of [
      '/history/',
      '/history/a/b',
      '/workouts/a/b',
      '/elsewhere/abc',
      '/exercises',
      '/exercises/',
      '/exercises/a/b',
      '/settings/',
      '/settings/a/b',
      '',
    ]) {
      expect(backFallback(path)).toBeNull();
    }
  });
});

describe('dispatchBack', () => {
  const removers: Array<() => void> = [];

  function push(close: () => void): () => void {
    const remove = pushBackHandler(close);
    removers.push(remove);
    return remove;
  }

  afterEach(() => {
    for (const remove of removers.splice(0)) remove();
  });

  it('runs the one registered handler, removes it and reports closed', () => {
    const close = vi.fn();
    push(close);

    expect(dispatchBack({ path: '/session', canGoBack: true })).toBe('closed');
    expect(close).toHaveBeenCalledTimes(1);
    expect(dispatchBack({ path: '/session', canGoBack: true })).toBe('minimize');
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('runs only the top handler when two are registered', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    push(lower);
    push(upper);

    expect(dispatchBack({ path: '/', canGoBack: true })).toBe('closed');
    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();

    expect(dispatchBack({ path: '/', canGoBack: true })).toBe('closed');
    expect(lower).toHaveBeenCalledTimes(1);
  });

  it('minimises on /session with no handler, even when history can go back', () => {
    expect(dispatchBack({ path: '/session', canGoBack: true })).toBe('minimize');
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('minimize');
  });

  it('goes back in history on another route when it can, and minimises when it cannot', () => {
    expect(dispatchBack({ path: '/settings', canGoBack: true })).toBe('history-back');
    expect(dispatchBack({ path: '/settings', canGoBack: false })).toBe('minimize');
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('minimize');
  });

  it('replaces the route with its fallback on a deep route when history cannot go back', () => {
    expect(dispatchBack({ path: '/history/abc', canGoBack: false })).toBe('replace-fallback');
    expect(dispatchBack({ path: '/workouts/new', canGoBack: false })).toBe('replace-fallback');
    expect(dispatchBack({ path: '/workouts/abc', canGoBack: false })).toBe('replace-fallback');
    expect(dispatchBack({ path: '/exercises/abc', canGoBack: false })).toBe('replace-fallback');
  });

  it('goes back in history on a deep route when it can', () => {
    expect(dispatchBack({ path: '/history/abc', canGoBack: true })).toBe('history-back');
    expect(dispatchBack({ path: '/workouts/new', canGoBack: true })).toBe('history-back');
    expect(dispatchBack({ path: '/exercises/abc', canGoBack: true })).toBe('history-back');
  });

  it('returns from the custom exercises list by history, else by its fallback', () => {
    const path = '/settings/exercises';
    expect(dispatchBack({ path, canGoBack: false })).toBe('replace-fallback');
    expect(dispatchBack({ path, canGoBack: true })).toBe('history-back');
  });

  it('still minimises on a root route with no history, and on /session', () => {
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('minimize');
    expect(dispatchBack({ path: '/history', canGoBack: false })).toBe('minimize');
    expect(dispatchBack({ path: '/session', canGoBack: false })).toBe('minimize');
  });

  it('closes an open sheet before it replaces the route', () => {
    const close = vi.fn();
    push(close);

    expect(dispatchBack({ path: '/history/abc', canGoBack: false })).toBe('closed');
    expect(close).toHaveBeenCalledTimes(1);
    expect(dispatchBack({ path: '/history/abc', canGoBack: false })).toBe('replace-fallback');

    push(close);
    expect(dispatchBack({ path: '/exercises/abc', canGoBack: false })).toBe('closed');
    expect(dispatchBack({ path: '/exercises/abc', canGoBack: false })).toBe('replace-fallback');
  });

  it('replaces the just-finished recap with Train, whether or not history can go back (D-13)', () => {
    expect(dispatchBack({ path: '/history/s1', canGoBack: false, recapAfterFinish: true })).toBe(
      'replace-train',
    );
    expect(dispatchBack({ path: '/history/s1', canGoBack: true, recapAfterFinish: true })).toBe(
      'replace-train',
    );
  });

  it('lets an open sheet, menu or edit mode close before the just-finished recap goes to Train', () => {
    const close = vi.fn();
    push(close);

    expect(dispatchBack({ path: '/history/s1', canGoBack: true, recapAfterFinish: true })).toBe(
      'closed',
    );
    expect(close).toHaveBeenCalledTimes(1);
    expect(dispatchBack({ path: '/history/s1', canGoBack: true, recapAfterFinish: true })).toBe(
      'replace-train',
    );
  });

  it('keeps the existing result for every other path when the flag is set', () => {
    expect(dispatchBack({ path: '/history', canGoBack: false, recapAfterFinish: true })).toBe(
      'minimize',
    );
    expect(dispatchBack({ path: '/history', canGoBack: true, recapAfterFinish: true })).toBe(
      'history-back',
    );
    expect(dispatchBack({ path: '/exercises/x', canGoBack: false, recapAfterFinish: true })).toBe(
      'replace-fallback',
    );
    expect(dispatchBack({ path: '/exercises/x', canGoBack: true, recapAfterFinish: true })).toBe(
      'history-back',
    );
    expect(dispatchBack({ path: '/session', canGoBack: true, recapAfterFinish: true })).toBe(
      'minimize',
    );
    expect(dispatchBack({ path: '/', canGoBack: false, recapAfterFinish: true })).toBe('minimize');
    expect(dispatchBack({ path: '/', canGoBack: true, recapAfterFinish: true })).toBe(
      'history-back',
    );
  });

  it('is the History variant when the flag is absent or false (D-14)', () => {
    expect(dispatchBack({ path: '/history/s1', canGoBack: true })).toBe('history-back');
    expect(dispatchBack({ path: '/history/s1', canGoBack: false })).toBe('replace-fallback');
    expect(dispatchBack({ path: '/history/s1', canGoBack: true, recapAfterFinish: false })).toBe(
      'history-back',
    );
  });

  it('removes only its own handler through the returned function, and twice is harmless', () => {
    const first = vi.fn();
    const second = vi.fn();
    const removeFirst = push(first);
    push(second);

    removeFirst();
    removeFirst();

    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('closed');
    expect(second).toHaveBeenCalledTimes(1);
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('minimize');
    expect(first).not.toHaveBeenCalled();
  });

  it('keeps two registrations of the same function separate', () => {
    const close = vi.fn();
    const removeA = push(close);
    push(close);

    removeA();
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('closed');
    expect(dispatchBack({ path: '/', canGoBack: false })).toBe('minimize');
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('installBackButton', () => {
  beforeEach(() => {
    addListener.mockResolvedValue({ remove: vi.fn().mockResolvedValue(undefined) });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('adds no listener on the web', async () => {
    isNativePlatform.mockReturnValue(false);

    const remove = await installBackButton(
      () => '/',
      () => {},
    );

    expect(addListener).not.toHaveBeenCalled();
    expect(() => remove()).not.toThrow();
  });

  it('adds exactly one backButton listener on Android and minimises on /session', async () => {
    isNativePlatform.mockReturnValue(true);
    await installBackButton(
      () => '/session',
      () => {},
    );

    expect(addListener).toHaveBeenCalledTimes(1);
    expect(addListener.mock.calls[0]?.[0]).toBe('backButton');

    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    listener({ canGoBack: true });

    expect(minimizeApp).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
  });

  it('goes back in history on another route and removes the listener on cleanup', async () => {
    isNativePlatform.mockReturnValue(true);
    const nativeRemove = vi.fn().mockResolvedValue(undefined);
    addListener.mockResolvedValue({ remove: nativeRemove });
    const remove = await installBackButton(
      () => '/settings',
      () => {},
    );

    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    listener({ canGoBack: true });
    expect(back).toHaveBeenCalledTimes(1);
    expect(minimizeApp).not.toHaveBeenCalled();

    remove();
    expect(nativeRemove).toHaveBeenCalledTimes(1);
  });

  it('replaces the route with the fallback on a deep route with no history to go back to', async () => {
    isNativePlatform.mockReturnValue(true);
    const replaceTo = vi.fn();
    await installBackButton(() => '/history/abc', replaceTo);
    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});

    listener({ canGoBack: false });

    expect(replaceTo).toHaveBeenCalledTimes(1);
    expect(replaceTo).toHaveBeenCalledWith('/history');
    expect(back).not.toHaveBeenCalled();
    expect(minimizeApp).not.toHaveBeenCalled();
  });

  it('replaces the just-finished recap with Train on a press, reading the flag at press time', async () => {
    isNativePlatform.mockReturnValue(true);
    const replaceTo = vi.fn();
    let flag = true;
    await installBackButton(
      () => '/history/s1',
      replaceTo,
      () => flag,
    );
    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});

    listener({ canGoBack: true });
    expect(replaceTo).toHaveBeenCalledTimes(1);
    expect(replaceTo).toHaveBeenCalledWith('/');
    expect(back).not.toHaveBeenCalled();
    expect(minimizeApp).not.toHaveBeenCalled();

    // The flag is read per press: an entry without it goes back normally.
    flag = false;
    replaceTo.mockClear();
    listener({ canGoBack: true });
    expect(replaceTo).not.toHaveBeenCalled();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('sends an editor route to the saved list, and does not replace when history can go back', async () => {
    isNativePlatform.mockReturnValue(true);
    const replaceTo = vi.fn();
    let path = '/workouts/new';
    await installBackButton(() => path, replaceTo);
    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});

    listener({ canGoBack: false });
    expect(replaceTo).toHaveBeenCalledWith('/workouts');

    replaceTo.mockClear();
    path = '/history/abc';
    listener({ canGoBack: true });
    expect(replaceTo).not.toHaveBeenCalled();
    expect(back).toHaveBeenCalledTimes(1);
  });
});

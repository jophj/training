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

import { dispatchBack, installBackButton, pushBackHandler } from './backButton';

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

    const remove = await installBackButton(() => '/');

    expect(addListener).not.toHaveBeenCalled();
    expect(() => remove()).not.toThrow();
  });

  it('adds exactly one backButton listener on Android and minimises on /session', async () => {
    isNativePlatform.mockReturnValue(true);
    await installBackButton(() => '/session');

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
    const remove = await installBackButton(() => '/settings');

    const listener = addListener.mock.calls[0]?.[1] as (event: { canGoBack: boolean }) => void;
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    listener({ canGoBack: true });
    expect(back).toHaveBeenCalledTimes(1);
    expect(minimizeApp).not.toHaveBeenCalled();

    remove();
    expect(nativeRemove).toHaveBeenCalledTimes(1);
  });
});

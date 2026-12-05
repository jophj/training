// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  native: false,
  listeners: [] as Array<(state: { isActive: boolean }) => void>,
  remove: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native } }));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: async (event: string, listener: (state: { isActive: boolean }) => void) => {
      if (event === 'appStateChange') mocks.listeners.push(listener);
      return { remove: mocks.remove };
    },
  },
}));

import { useToday } from './useToday';

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

async function flushAsync(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setImmediate(resolve));
  });
}

describe('useToday', () => {
  beforeEach(() => {
    mocks.native = false;
    mocks.listeners.length = 0;
    mocks.remove.mockClear();
    setVisibility('visible');
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    // Sunday 2026-12-06, 30 seconds before local midnight.
    vi.setSystemTime(new Date(2026, 11, 6, 23, 59, 30));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the device date and rolls over at the next local midnight', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-06');

    act(() => {
      vi.advanceTimersByTime(31_000);
    });

    expect(result.current).toBe('2026-12-07');
  });

  it('keeps rolling over on the following midnights without a reload', () => {
    const { result } = renderHook(() => useToday());

    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(result.current).toBe('2026-12-07');

    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(result.current).toBe('2026-12-08');
  });

  it('re-reads the date when the page becomes visible after a long sleep', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-12-06');

    vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current).toBe('2026-12-09');
  });

  it('does not re-render on visibilitychange on the same day', () => {
    let renders = 0;
    renderHook(() => {
      renders += 1;
      return useToday();
    });
    const before = renders;

    vi.setSystemTime(new Date(2026, 11, 6, 23, 59, 40));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(renders).toBe(before);
  });

  it('ignores visibilitychange while the page is hidden', () => {
    const { result } = renderHook(() => useToday());

    vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
    setVisibility('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current).toBe('2026-12-06');
  });

  it('leaves no timer pending after unmount', () => {
    const { unmount } = renderHook(() => useToday());
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops listening for visibility after unmount', () => {
    const { result, unmount } = renderHook(() => useToday());
    unmount();

    vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
    document.dispatchEvent(new Event('visibilitychange'));

    expect(result.current).toBe('2026-12-06');
  });

  describe('on the Android app', () => {
    beforeEach(() => {
      mocks.native = true;
    });

    it('updates when the app resumes after a date jump', async () => {
      const { result } = renderHook(() => useToday());
      await flushAsync();
      expect(mocks.listeners).toHaveLength(1);

      vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
      act(() => {
        mocks.listeners[0]?.({ isActive: true });
      });

      expect(result.current).toBe('2026-12-09');
    });

    it('does not re-read when the app goes to the background', async () => {
      const { result } = renderHook(() => useToday());
      await flushAsync();

      vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
      act(() => {
        mocks.listeners[0]?.({ isActive: false });
      });

      expect(result.current).toBe('2026-12-06');
    });

    it('removes the app listener handle on unmount', async () => {
      const { unmount } = renderHook(() => useToday());
      await flushAsync();

      unmount();

      expect(mocks.remove).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('removes the handle even when unmounted before the listener registers', async () => {
      const { unmount } = renderHook(() => useToday());
      unmount();
      await flushAsync();

      expect(mocks.remove).toHaveBeenCalledTimes(1);
    });
  });
});

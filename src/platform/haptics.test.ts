import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.fn();
const selectionStart = vi.fn();
const selectionChanged = vi.fn();
const selectionEnd = vi.fn();
const impact = vi.fn();

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => isNativePlatform(),
  },
  registerPlugin: () => ({
    selectionStart: () => selectionStart(),
    selectionChanged: () => selectionChanged(),
    selectionEnd: () => selectionEnd(),
    impact: (options: unknown) => impact(options),
  }),
}));

// The module keeps its throttle and warn-once state, so every test imports a fresh copy.
async function load() {
  vi.resetModules();
  return import('./haptics');
}

describe('haptics on the web', () => {
  const vibrate = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    isNativePlatform.mockReturnValue(false);
    vi.stubGlobal('navigator', { vibrate });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('vibrates 5 ms per tick and drops a tick less than 30 ms after the previous one', async () => {
    const { hapticTick } = await load();
    hapticTick();
    vi.advanceTimersByTime(10);
    hapticTick();
    vi.advanceTimersByTime(19);
    hapticTick();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(5);

    vi.advanceTimersByTime(1);
    hapticTick();
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('vibrates 10 ms when a set is logged and does nothing at gesture start and end', async () => {
    const { hapticGestureEnd, hapticGestureStart, hapticLogged } = await load();
    hapticGestureStart();
    hapticGestureEnd();
    expect(vibrate).not.toHaveBeenCalled();
    hapticLogged();
    expect(vibrate).toHaveBeenCalledWith(10);
  });

  it('does nothing where vibrate is missing', async () => {
    vi.stubGlobal('navigator', {});
    const { hapticLogged, hapticTick } = await load();
    expect(() => {
      hapticTick();
      hapticLogged();
    }).not.toThrow();
  });
});

describe('haptics on Android', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(2_000_000);
    isNativePlatform.mockReturnValue(true);
    for (const call of [selectionStart, selectionChanged, selectionEnd, impact]) {
      call.mockResolvedValue(undefined);
    }
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('maps the gesture to selectionStart, selectionChanged (throttled), selectionEnd', async () => {
    const { hapticGestureEnd, hapticGestureStart, hapticTick } = await load();
    hapticGestureStart();
    hapticTick();
    vi.advanceTimersByTime(29);
    hapticTick();
    vi.advanceTimersByTime(1);
    hapticTick();
    hapticGestureEnd();
    expect(selectionStart).toHaveBeenCalledTimes(1);
    expect(selectionChanged).toHaveBeenCalledTimes(2);
    expect(selectionEnd).toHaveBeenCalledTimes(1);
  });

  it('uses a light impact when a set is logged', async () => {
    const { hapticLogged } = await load();
    hapticLogged();
    expect(impact).toHaveBeenCalledWith({ style: 'LIGHT' });
  });

  it('swallows a rejection (UNIMPLEMENTED before the plugin is installed) and logs only its name, once', async () => {
    const unimplemented = Object.assign(
      new Error('"Haptics" plugin is not implemented on android'),
      {
        name: 'UnimplementedError',
      },
    );
    selectionStart.mockRejectedValue(unimplemented);
    selectionChanged.mockRejectedValue(unimplemented);
    impact.mockRejectedValue(unimplemented);
    const { hapticGestureStart, hapticLogged, hapticTick } = await load();

    expect(() => {
      hapticGestureStart();
      hapticTick();
      hapticLogged();
    }).not.toThrow();
    await vi.advanceTimersByTimeAsync(0);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Haptics unavailable:', 'UnimplementedError');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('plugin is not implemented');
  });

  it('swallows a call that throws synchronously', async () => {
    selectionEnd.mockImplementation(() => {
      throw new Error('boom');
    });
    const { hapticGestureEnd } = await load();
    expect(() => hapticGestureEnd()).not.toThrow();
  });
});

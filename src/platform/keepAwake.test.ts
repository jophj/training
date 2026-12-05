import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { createKeepAwake, type KeepAwakeNative } from './keepAwake';

type AsyncVoid = () => Promise<void>;

interface FakeSentinel {
  released: boolean;
  release: Mock<AsyncVoid>;
}

function fakeSentinel(): FakeSentinel {
  const sentinel: FakeSentinel = {
    released: false,
    release: vi.fn<AsyncVoid>(async () => {
      sentinel.released = true;
    }),
  };
  return sentinel;
}

function fakeNative(): { [K in keyof KeepAwakeNative]: Mock<AsyncVoid> } {
  return {
    keepAwake: vi.fn<AsyncVoid>(async () => {}),
    allowSleep: vi.fn<AsyncVoid>(async () => {}),
  };
}

function setup(options: { native?: boolean; wakeLock?: boolean } = {}) {
  const native = fakeNative();
  const sentinels: FakeSentinel[] = [];
  const request = vi.fn<() => Promise<FakeSentinel>>(async () => {
    const sentinel = fakeSentinel();
    sentinels.push(sentinel);
    return sentinel;
  });
  const nav = options.wakeLock === false ? {} : { wakeLock: { request } };
  const port = createKeepAwake({
    native,
    nativeAvailable: () => options.native === true,
    nav: () => nav,
  });
  return { port, native, request, sentinels };
}

describe('keepAwake port', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  beforeEach(() => {
    warn.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('uses the native plugin once and makes no wake lock request when it is available', async () => {
    const { port, native, request } = setup({ native: true });
    await port.acquire();
    expect(native.keepAwake).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
  });

  it('falls back to the wake lock when the native call rejects', async () => {
    const { port, native, request } = setup({ native: true });
    native.keepAwake.mockRejectedValue(
      Object.assign(new Error('"KeepAwake" plugin is not implemented'), {
        name: 'UnimplementedError',
      }),
    );
    await port.acquire();
    expect(request).toHaveBeenCalledWith('screen');
    // The error name only, never the message.
    expect(warn).toHaveBeenCalledWith('Keep awake unavailable:', 'UnimplementedError');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('is not implemented');
  });

  it('resolves without throwing when neither native nor a wake lock exists', async () => {
    const { port, request } = setup({ wakeLock: false });
    await expect(port.acquire()).resolves.toBeUndefined();
    await expect(port.release()).resolves.toBeUndefined();
    expect(request).not.toHaveBeenCalled();
    expect(port.isWebSupported()).toBe(false);
  });

  it('swallows a rejected wake lock request and logs only its name, once', async () => {
    const { port, request } = setup();
    request.mockRejectedValue(
      Object.assign(new Error('Document is not visible'), { name: 'NotAllowedError' }),
    );
    await expect(port.acquire()).resolves.toBeUndefined();
    await expect(port.acquire()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Keep awake unavailable:', 'NotAllowedError');
  });

  it('holds one sentinel when acquired twice', async () => {
    const { port, request } = setup();
    await port.acquire();
    await port.acquire();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('requests again after the browser released the sentinel itself', async () => {
    const { port, request, sentinels } = setup();
    await port.acquire();
    sentinels[0].released = true;
    await port.acquire();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('release calls allowSleep (native) and the sentinel release, then a new acquire requests again', async () => {
    const { port, native, request, sentinels } = setup({ native: true });
    native.keepAwake.mockRejectedValue(new Error('x'));
    await port.acquire();
    expect(request).toHaveBeenCalledTimes(1);

    await port.release();
    expect(native.allowSleep).toHaveBeenCalledTimes(1);
    expect(sentinels[0].release).toHaveBeenCalledTimes(1);

    await port.acquire();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('release never throws when allowSleep or the sentinel release rejects', async () => {
    const { port, native, sentinels } = setup({ native: true });
    native.keepAwake.mockRejectedValue(new Error('x'));
    await port.acquire();
    native.allowSleep.mockRejectedValue(new Error('y'));
    sentinels[0].release.mockRejectedValue(new Error('z'));
    await expect(port.release()).resolves.toBeUndefined();
  });

  it('drops a lock that was granted after a release ran', async () => {
    const { port, request, sentinels } = setup();
    let grant: (() => void) | undefined;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          grant = () => {
            const sentinel = fakeSentinel();
            sentinels.push(sentinel);
            resolve(sentinel);
          };
        }),
    );
    const pending = port.acquire();
    await port.release();
    grant?.();
    await pending;
    expect(sentinels[0].release).toHaveBeenCalledTimes(1);
  });

  it('holds exactly one wake lock when two acquires overlap, and release releases it (WR-02)', async () => {
    const { port, request, sentinels } = setup();
    const grants: (() => void)[] = [];
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          grants.push(() => {
            const sentinel = fakeSentinel();
            sentinels.push(sentinel);
            resolve(sentinel);
          });
        }),
    );

    const first = port.acquire();
    const second = port.acquire();
    for (const grant of grants) grant();
    await Promise.all([first, second]);

    expect(request).toHaveBeenCalledTimes(1);
    expect(sentinels).toHaveLength(1);

    await port.release();
    expect(sentinels[0].release).toHaveBeenCalledTimes(1);
    expect(sentinels.every((sentinel) => sentinel.released)).toBe(true);
  });

  it('does not share a request that was in flight before a release with an acquire after it (WR-02)', async () => {
    const { port, request, sentinels } = setup();
    const grants: (() => void)[] = [];
    request.mockImplementation(
      () =>
        new Promise((resolve) => {
          grants.push(() => {
            const sentinel = fakeSentinel();
            sentinels.push(sentinel);
            resolve(sentinel);
          });
        }),
    );

    const before = port.acquire();
    await port.release();
    const after = port.acquire();
    for (const grant of grants) grant();
    await Promise.all([before, after]);

    // The old request drops its lock; the new one is the single lock that stays held.
    expect(request).toHaveBeenCalledTimes(2);
    expect(sentinels.filter((sentinel) => !sentinel.released)).toHaveLength(1);
    await port.release();
    expect(sentinels.every((sentinel) => sentinel.released)).toBe(true);
  });

  it('can request again after a synchronous request failure cleared the in-flight slot (WR-02)', async () => {
    const { port, request } = setup();
    request.mockImplementationOnce(() => {
      throw new Error('x');
    });
    await expect(port.acquire()).resolves.toBeUndefined();
    await port.acquire();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('reports web support from the wake lock presence', () => {
    expect(setup().port.isWebSupported()).toBe(true);
    expect(setup({ wakeLock: false }).port.isWebSupported()).toBe(false);
  });
});

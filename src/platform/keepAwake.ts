import { Capacitor, registerPlugin } from '@capacitor/core';

// Keeps the screen on during a session. Two paths behind one port:
//   Android: the community KeepAwake plugin, reached by name through registerPlugin (the npm
//   package is never imported by app code). It is installed in plan 03-11; before that Capacitor
//   reports the plugin as unavailable and the web path below runs instead.
//   Web / PWA: the Screen Wake Lock API, which the browser releases whenever the page is hidden,
//   so the caller acquires again when the page becomes visible.
// Nothing here ever throws or rejects: a failed or unsupported lock is silent, because logging a
// set never depends on the screen staying on.

/** The plugin methods used here. registerPlugin needs no npm import. */
export interface KeepAwakeNative {
  keepAwake(): Promise<void>;
  allowSleep(): Promise<void>;
}

export interface KeepAwakePort {
  acquire(): Promise<void>;
  release(): Promise<void>;
  isWebSupported(): boolean;
}

interface Sentinel {
  released: boolean;
  release(): Promise<void>;
}

/** The part of Navigator this port reads. */
interface NavigatorLike {
  wakeLock?: { request(type: 'screen'): Promise<Sentinel> };
}

export interface KeepAwakeDeps {
  native: KeepAwakeNative;
  nativeAvailable: () => boolean;
  nav: () => NavigatorLike | undefined;
}

export function createKeepAwake(deps: KeepAwakeDeps): KeepAwakePort {
  let sentinel: Sentinel | null = null;
  let reportedFailure = false;

  /** Logs the error name once (never the message), then stays quiet. */
  function reportOnce(error: unknown) {
    if (reportedFailure) return;
    reportedFailure = true;
    console.warn('Keep awake unavailable:', error instanceof Error ? error.name : 'UnknownError');
  }

  function webLock(): NavigatorLike['wakeLock'] {
    const nav = deps.nav();
    return nav && 'wakeLock' in nav ? nav.wakeLock : undefined;
  }

  // Bumped by every release, so a request that was still in flight when the release ran drops its
  // lock instead of holding it after the session ended.
  let epoch = 0;

  async function acquireWeb() {
    const lock = webLock();
    if (!lock) return;
    // One sentinel at a time; the browser flips `released` when it drops the lock itself.
    if (sentinel && !sentinel.released) return;
    const startedAt = epoch;
    try {
      const granted = await lock.request('screen');
      if (startedAt !== epoch) {
        await granted.release().catch(reportOnce);
        return;
      }
      sentinel = granted;
    } catch (error) {
      sentinel = null;
      reportOnce(error);
    }
  }

  return {
    async acquire() {
      if (deps.nativeAvailable()) {
        try {
          await deps.native.keepAwake();
          return;
        } catch (error) {
          reportOnce(error);
          // Fall through to the web API.
        }
      }
      await acquireWeb();
    },
    async release() {
      epoch += 1;
      if (deps.nativeAvailable()) {
        try {
          await deps.native.allowSleep();
        } catch (error) {
          reportOnce(error);
        }
      }
      const held = sentinel;
      sentinel = null;
      if (held) {
        try {
          await held.release();
        } catch (error) {
          reportOnce(error);
        }
      }
    },
    isWebSupported() {
      return webLock() !== undefined;
    },
  };
}

export const keepAwake: KeepAwakePort = createKeepAwake({
  native: registerPlugin<KeepAwakeNative>('KeepAwake'),
  nativeAvailable: () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('KeepAwake'),
  nav: () => (typeof navigator === 'undefined' ? undefined : (navigator as NavigatorLike)),
});

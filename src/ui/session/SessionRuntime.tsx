import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { db } from '../../db/schema';
import { getActiveSession } from '../../db/sessionRepo';
import { loadSessionSettings } from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';

/**
 * Holds the screen on while `hold` is true and the app is in the foreground. Acquires when the
 * page is visible, releases when it is hidden and acquires again when it returns (the browser
 * drops a web wake lock whenever the page is hidden). On Android the same is driven by the app
 * state events. Every call is idempotent, so a StrictMode double effect is harmless, and cleanup
 * always releases.
 */
function useKeepAwake(hold: boolean) {
  useEffect(() => {
    if (!hold) return;
    let cancelled = false;
    let removeAppListener: (() => void) | undefined;

    const sync = (visible: boolean) => {
      if (visible) void keepAwake.acquire();
      else void keepAwake.release();
    };
    const onVisibility = () => sync(document.visibilityState === 'visible');

    document.addEventListener('visibilitychange', onVisibility);
    onVisibility();

    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          const { App } = await import('@capacitor/app');
          const handle = await App.addListener('appStateChange', ({ isActive }) => sync(isActive));
          if (cancelled) void handle.remove().catch(logError);
          else removeAppListener = () => void handle.remove().catch(logError);
        } catch (error) {
          logError(error);
        }
      })();
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      removeAppListener?.();
      void keepAwake.release();
    };
  }, [hold]);
}

function logError(error: unknown): void {
  console.warn('App state listener failed:', error instanceof Error ? error.name : 'Error');
}

/**
 * App-wide session effects, mounted once beside ResumeGate so they hold on every screen (Train and
 * Settings included), not only on /session. Renders nothing. Today: keep the screen on while a
 * session is active and the keep-awake setting is on.
 */
export function SessionRuntime() {
  const activeSession = useLiveQuery(() => getActiveSession(db), []);
  // Undefined until the first read resolves: nothing is held while the setting is still unknown,
  // so a user who turned it off never gets a brief lock.
  const settings = useLiveQuery(() => loadSessionSettings(db), []);

  useKeepAwake(activeSession !== undefined && settings?.keepAwake === true);

  return null;
}

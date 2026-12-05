import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { appRestService } from '../../app/rest/restService';
import { db } from '../../db/schema';
import { getActiveSession } from '../../db/sessionRepo';
import { loadSessionSettings } from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';
import { clearLegacyRestAlert } from '../../platform/restAlerts';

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
 * Keeps the stored rest timer in step with the live session. `activeId` is undefined until the
 * first read resolves, null with no active session. A timer of another session is deleted when the
 * id first resolves and whenever it changes.
 */
function useRestTimerSync(activeId: string | null | undefined) {
  useEffect(() => {
    if (activeId === undefined) return;
    void appRestService.reconcile(activeId);
  }, [activeId]);
}

/**
 * App-wide session effects, mounted once beside ResumeGate so they hold on every screen (Train and
 * Settings included), not only on /session. Renders nothing. It keeps the screen on while a session
 * is active and the keep-awake setting is on, keeps the stored rest timer in step with the active
 * session, and clears the rest alert that version 0.3.0 may have left on Android, once per app
 * start (the cleanup is idempotent, so a StrictMode double effect is harmless).
 */
export function SessionRuntime() {
  // Undefined while loading, null with no active session, else the active session's id.
  const activeId = useLiveQuery(async () => (await getActiveSession(db))?.id ?? null, []);
  // Undefined until the first read resolves: nothing is held while the setting is still unknown,
  // so a user who turned it off never gets a brief lock.
  const settings = useLiveQuery(() => loadSessionSettings(db), []);

  useKeepAwake(typeof activeId === 'string' && settings?.keepAwake === true);
  useRestTimerSync(activeId);

  useEffect(() => {
    void clearLegacyRestAlert();
  }, []);

  return null;
}

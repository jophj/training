import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { appRestService } from '../../app/rest/restService';
import { db } from '../../db/schema';
import { getActiveSession } from '../../db/sessionRepo';
import { loadSessionSettings } from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';
import { restAlerts } from '../../platform/restAlerts';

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
 * Keeps the stored rest timer and the system rest alert in step with the live session. `activeId`
 * is undefined until the first read resolves, null with no active session. Reconciles (a timer of
 * another session is deleted with its alert, a running one gets its alert set again, a past one
 * gets none) and re-reads notification permission and exact-alarm state when the id first
 * resolves, whenever it changes and every time the app comes back to the foreground. Nothing here
 * ever asks the user for a permission.
 */
function useRestAlertSync(activeId: string | null | undefined) {
  const latestId = useRef(activeId);
  latestId.current = activeId;

  useEffect(() => {
    if (activeId === undefined) return;
    void appRestService.reconcile(activeId);
    void appRestService.refreshAlertStatus();
  }, [activeId]);

  useEffect(() => {
    let cancelled = false;
    let removeAppListener: (() => void) | undefined;

    const resume = () => {
      const id = latestId.current;
      if (id === undefined) return;
      void appRestService.reconcile(id);
      void appRestService.refreshAlertStatus();
    };

    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          const { App } = await import('@capacitor/app');
          const handle = await App.addListener('appStateChange', ({ isActive }) => {
            if (isActive) resume();
          });
          if (cancelled) void handle.remove().catch(logError);
          else removeAppListener = () => void handle.remove().catch(logError);
        } catch (error) {
          logError(error);
        }
      })();
      return () => {
        cancelled = true;
        removeAppListener?.();
      };
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') resume();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
}

/** Opens the live session when the rest alert is tapped. The tap payload is ignored. */
function useRestAlertTap() {
  const [, navigate] = useLocation();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    let cancelled = false;
    let remove: (() => void) | undefined;
    void restAlerts
      .onTap(() => navigateRef.current('/session'))
      .then((remover) => {
        if (cancelled) remover();
        else remove = remover;
      });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);
}

/**
 * App-wide session effects, mounted once beside ResumeGate so they hold on every screen (Train and
 * Settings included), not only on /session. Renders nothing. It keeps the screen on while a
 * session is active and the keep-awake setting is on, and keeps the rest timer and its system alert
 * in step with the active session (reconcile at start, on resume and when the session changes; a
 * tap on the alert opens /session).
 */
export function SessionRuntime() {
  // Undefined while loading, null with no active session, else the active session's id.
  const activeId = useLiveQuery(async () => (await getActiveSession(db))?.id ?? null, []);
  // Undefined until the first read resolves: nothing is held while the setting is still unknown,
  // so a user who turned it off never gets a brief lock.
  const settings = useLiveQuery(() => loadSessionSettings(db), []);

  useKeepAwake(typeof activeId === 'string' && settings?.keepAwake === true);
  useRestAlertSync(activeId);
  useRestAlertTap();

  return null;
}

import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { localDay } from '../../domain/time';

function logError(error: unknown): void {
  console.warn('App state listener failed:', error instanceof Error ? error.name : 'Error');
}

/** Milliseconds from `now` to one second after the next local midnight. */
function msToNextMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1_000, next.getTime() - now.getTime() + 1_000);
}

/**
 * The device's local calendar date (D-17), re-read at the next local midnight, when the page
 * becomes visible again and when the native app resumes, so a screen computed against it rolls
 * over without a reload. The state only changes when the date text does, so a re-read on the same
 * day does not re-render.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => localDay(new Date()));

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let removeAppListener: (() => void) | undefined;

    const reread = () => {
      const next = localDay(new Date());
      setToday((current) => (current === next ? current : next));
    };
    const arm = () => {
      timer = setTimeout(() => {
        reread();
        arm();
      }, msToNextMidnight(new Date()));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        reread();
        // A jump of the clock moves the next midnight, so the timer is armed again.
        clearTimeout(timer);
        arm();
      }
    };

    arm();
    document.addEventListener('visibilitychange', onVisibility);

    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          const { App } = await import('@capacitor/app');
          const handle = await App.addListener('appStateChange', ({ isActive }) => {
            if (isActive) {
              reread();
              clearTimeout(timer);
              arm();
            }
          });
          if (cancelled) void handle.remove().catch(logError);
          else removeAppListener = () => void handle.remove().catch(logError);
        } catch (error) {
          logError(error);
        }
      })();
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      removeAppListener?.();
    };
  }, []);

  return today;
}

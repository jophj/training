import { useEffect, useSyncExternalStore } from 'react';
import { appRestService } from '../../app/rest/restService';
import type { RestAlertStatus } from '../../platform/restAlerts';

/**
 * The notification permission and exact-alarm state the rest service last read, or null before the
 * first read finished. Reading starts on mount; the runtime re-reads on every app resume, so the
 * value follows changes made in Android settings.
 */
export function useRestAlertStatus(): RestAlertStatus | null {
  const status = useSyncExternalStore(
    appRestService.subscribeAlertStatus,
    appRestService.getAlertStatus,
  );
  useEffect(() => {
    void appRestService.refreshAlertStatus();
  }, []);
  return status;
}

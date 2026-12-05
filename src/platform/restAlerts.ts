import { Capacitor, registerPlugin } from '@capacitor/core';

// Version 0.3.0 scheduled a notification when a rest ended. The rest timer now counts up and has no
// end, so this module only removes what 0.3.0 may have left on Android: a pending alert (which the
// plugin also restores after a reboot), a delivered one, and the rest channel listed in Android's
// app settings. The web version only ever held an in-page timeout, which dies with the page, so
// there is nothing to clear there.
//
// The plugin is reached by name through registerPlugin with local types, never through an import
// of its npm package, so the web build carries no plugin code.

/** The fixed id the 0.3.0 rest alert used. */
export const REST_ALERT_ID = 3201;
/** The id of the 0.3.0 rest notification channel. */
export const REST_CHANNEL_ID = 'rest-timer-v1';

// The method names and parameters of @capacitor/local-notifications 9.0.0 that the cleanup uses.
export interface LegacyRestAlertNative {
  cancel(options: { notifications: { id: number }[] }): Promise<void>;
  removeDeliveredNotificationsById(options: { ids: number[] }): Promise<void>;
  deleteChannel(options: { id: string }): Promise<void>;
}

export interface LegacyRestAlertCleanupDeps {
  /** True when the app runs natively and the plugin is installed. */
  available: () => boolean;
}

/** Logs the error name only (never the message, which could carry data). */
function report(error: unknown) {
  console.warn('Rest alert cleanup failed:', error instanceof Error ? error.name : 'Error');
}

/** Runs one native call; a rejection or a synchronous throw is reported and never propagates. */
async function guarded(call: () => Promise<void>): Promise<void> {
  try {
    await call();
  } catch (error) {
    report(error);
  }
}

/**
 * Returns the cleanup: cancels the pending 0.3.0 rest alert, removes a delivered one and deletes
 * the rest channel. The three calls run one after another and each is guarded, so a failing call
 * never stops the next one. The cleanup never rejects, and it does nothing off Android.
 */
export function createLegacyRestAlertCleanup(
  native: LegacyRestAlertNative,
  { available }: LegacyRestAlertCleanupDeps,
): () => Promise<void> {
  return async () => {
    if (!available()) return;
    await guarded(() => native.cancel({ notifications: [{ id: REST_ALERT_ID }] }));
    await guarded(() => native.removeDeliveredNotificationsById({ ids: [REST_ALERT_ID] }));
    await guarded(() => native.deleteChannel({ id: REST_CHANNEL_ID }));
  };
}

export const clearLegacyRestAlert: () => Promise<void> = createLegacyRestAlertCleanup(
  registerPlugin<LegacyRestAlertNative>('LocalNotifications'),
  {
    available: () =>
      Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications'),
  },
);

import { Capacitor, registerPlugin } from '@capacitor/core';
import { restCopy } from '../ui/copy/rest';

// The alert that reaches a locked phone when a rest ends (LOG-06). Every native call lives here;
// nothing else touches the plugin. The plugin is reached by name through registerPlugin with local
// types, never through an import of its npm package, so the web build carries no plugin code and
// the app works (with the in-app timer only) before the plugin is installed in plan 03-11.
//
// Two rules keep the system from interrupting a workout:
//   - schedule() of the plugin opens the notification permission dialog and the "Alarms &
//     reminders" screen by itself, so this adapter reads both states first and only schedules when
//     notifications are granted. Exactness follows the exact-alarm check, never the plugin default.
//   - a schedule time in the past fires at once, so nothing is scheduled within one second of now.
// Every call swallows its rejection (UNIMPLEMENTED before the install) and logs the error name once.

/** One fixed id: every schedule replaces the previous rest alert. */
export const REST_ALERT_ID = 3201;
/** Versioned: channel settings are fixed once created, a change needs a -v2 channel. */
export const REST_CHANNEL_ID = 'rest-timer-v1';

/** Channel importance 4 is a heads-up notification. */
const CHANNEL_IMPORTANCE = 4;
/** A short silent resource (added in plan 03-11): vibrate without the default notification sound. */
const CHANNEL_SOUND = 'rest_silent.wav';
/** Nothing is scheduled closer to now than this: a past time would fire immediately. */
const MIN_LEAD_MS = 1000;

export type DisplayPermission =
  | 'granted'
  | 'prompt'
  | 'prompt-with-rationale'
  | 'denied'
  | 'unavailable';

export interface RestAlertStatus {
  display: DisplayPermission;
  exact: 'granted' | 'denied' | 'unavailable';
}

export interface RestAlertsPort {
  /** Reads notification permission and exact-alarm state. Never asks the user anything. */
  status(): Promise<RestAlertStatus>;
  /** Shows the system permission dialog. Only an explicit user action may call this. */
  requestPermission(): Promise<DisplayPermission>;
  /** Opens the system "Alarms & reminders" screen. Only an explicit user action may call this. */
  openExactAlarmSettings(): Promise<void>;
  /**
   * Replaces the pending alert with one at `endsAt`. 'native' means a system alert is pending, so
   * the app must not vibrate on its own at the end; 'none' means nothing is pending. Never rejects.
   */
  schedule(endsAt: number, title: string, body: string): Promise<'native' | 'none'>;
  /** Removes the pending alert and a delivered one. Never rejects. */
  cancel(): Promise<void>;
  /** Calls `handler` when the user taps the alert. Resolves to a function that stops listening. */
  onTap(handler: () => void): Promise<() => void>;
}

type NativePermission = 'granted' | 'prompt' | 'prompt-with-rationale' | 'denied';

// The method names and result shapes of @capacitor/local-notifications 9.0.0, typed locally.
export interface LocalNotificationsNative {
  checkPermissions(): Promise<{ display: NativePermission }>;
  requestPermissions(): Promise<{ display: NativePermission }>;
  checkExactNotificationSetting(): Promise<{ exact_alarm: NativePermission }>;
  changeExactNotificationSetting(): Promise<{ exact_alarm: NativePermission }>;
  createChannel(channel: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    vibration?: boolean;
    sound?: string;
  }): Promise<void>;
  schedule(options: { notifications: unknown[] }): Promise<unknown>;
  cancel(options: { notifications: { id: number }[] }): Promise<void>;
  removeDeliveredNotificationsById(options: { ids: number[] }): Promise<void>;
  addListener(
    eventName: 'localNotificationActionPerformed',
    listener: () => void,
  ): Promise<{ remove(): Promise<void> }>;
}

export interface AndroidRestAlertsDeps {
  now?: () => number;
  /** True when the app runs natively and the plugin is installed. */
  available: () => boolean;
}

/** Logs the error name once (never the message, which could carry data), then stays quiet. */
function createReporter() {
  let reported = false;
  return (error: unknown) => {
    if (reported) return;
    reported = true;
    console.warn('Rest alerts unavailable:', error instanceof Error ? error.name : 'Error');
  };
}

export function createAndroidRestAlerts(
  native: LocalNotificationsNative,
  { now = () => Date.now(), available }: AndroidRestAlertsDeps,
): RestAlertsPort {
  const reportOnce = createReporter();
  let channelReady = false;

  async function ensureChannel() {
    if (channelReady) return;
    await native.createChannel({
      id: REST_CHANNEL_ID,
      name: restCopy.channel.name,
      description: restCopy.channel.description,
      importance: CHANNEL_IMPORTANCE,
      vibration: true,
      sound: CHANNEL_SOUND,
    });
    // Creating a channel that already exists changes nothing, so once per run is enough.
    channelReady = true;
  }

  return {
    async status() {
      if (!available()) return { display: 'unavailable', exact: 'unavailable' };
      try {
        const [permission, exact] = await Promise.all([
          native.checkPermissions(),
          native.checkExactNotificationSetting(),
        ]);
        return {
          display: permission.display,
          exact: exact.exact_alarm === 'granted' ? 'granted' : 'denied',
        };
      } catch (error) {
        reportOnce(error);
        return { display: 'unavailable', exact: 'unavailable' };
      }
    },

    async requestPermission() {
      if (!available()) return 'unavailable';
      try {
        return (await native.requestPermissions()).display;
      } catch (error) {
        reportOnce(error);
        return 'unavailable';
      }
    },

    async openExactAlarmSettings() {
      if (!available()) return;
      try {
        await native.changeExactNotificationSetting();
      } catch (error) {
        reportOnce(error);
      }
    },

    async schedule(endsAt, title, body) {
      if (!available() || endsAt <= now() + MIN_LEAD_MS) return 'none';
      try {
        // The plugin would ask for permission or open a settings screen itself: read, never ask.
        if ((await native.checkPermissions()).display !== 'granted') return 'none';
        const exact = (await native.checkExactNotificationSetting()).exact_alarm === 'granted';
        await ensureChannel();
        // If the schedule below were to reject, an older pending alert must not fire at its stale time.
        await native.cancel({ notifications: [{ id: REST_ALERT_ID }] }).catch(reportOnce);
        await native.schedule({
          notifications: [
            {
              id: REST_ALERT_ID,
              title,
              body,
              channelId: REST_CHANNEL_ID,
              schedule: { at: new Date(endsAt), allowWhileIdle: true },
              isExactNotification: exact,
              autoCancel: true,
            },
          ],
        });
        return 'native';
      } catch (error) {
        reportOnce(error);
        return 'none';
      }
    },

    async cancel() {
      if (!available()) return;
      // Cancelling removes only the pending alarm; a delivered notification needs its own call.
      await native.cancel({ notifications: [{ id: REST_ALERT_ID }] }).catch(reportOnce);
      await native.removeDeliveredNotificationsById({ ids: [REST_ALERT_ID] }).catch(reportOnce);
    },

    async onTap(handler) {
      if (!available()) return () => {};
      try {
        // The event payload is ignored: a tap only ever opens the live session.
        const handle = await native.addListener('localNotificationActionPerformed', () =>
          handler(),
        );
        return () => {
          void handle.remove().catch(reportOnce);
        };
      } catch (error) {
        reportOnce(error);
        return () => {};
      }
    },
  };
}

const androidAvailable = () =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');

/** Stands in off Android until the web adapter exists: reports nothing available. */
const unavailablePort: RestAlertsPort = {
  status: async () => ({ display: 'unavailable', exact: 'unavailable' }),
  requestPermission: async () => 'unavailable',
  openExactAlarmSettings: async () => {},
  schedule: async () => 'none',
  cancel: async () => {},
  onTap: async () => () => {},
};

export interface WebRestAlertsDeps {
  now?: () => number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  getNotification: () =>
    | {
        readonly permission: NotificationPermission;
        requestPermission(): Promise<NotificationPermission>;
      }
    | undefined;
  getDocument: () => { readonly visibilityState: string } | undefined;
  getServiceWorker: () =>
    | {
        readonly ready: Promise<{
          showNotification(title: string, options?: { body?: string; tag?: string }): Promise<void>;
        }>;
      }
    | undefined;
}

export function createWebRestAlerts(_deps: WebRestAlertsDeps): RestAlertsPort {
  return unavailablePort;
}

export const restAlerts: RestAlertsPort = Capacitor.isNativePlatform()
  ? createAndroidRestAlerts(registerPlugin<LocalNotificationsNative>('LocalNotifications'), {
      available: androidAvailable,
    })
  : unavailablePort;

# API Coverage — Phase 3 native and web device APIs

> Full coverage by default. Opt-outs are explicit, reasoned decisions.

Surfaces are taken from the published type definitions (`dist/esm/definitions.d.ts`) of
`@capacitor/local-notifications@9.0.0`, `@capacitor-community/keep-awake@8.0.1` and
`@capacitor/haptics@9.0.0`, read on 2026-12-05. App code reaches the plugins only through
`registerPlugin` adapters in `src/platform` (CONTEXT). The web adapters are a second integration
of the same needs, so they are decided from a full-coverage baseline too.

## @capacitor/local-notifications 9.0.0 (Android rest alert: 03-07, 03-09, 03-11)

| capability | decision | reason |
|---|---|---|
| LocalNotifications.schedule | INTEGRATE | 03-07 restAlerts.schedule: fixed id 3201, channel rest-timer-v1, allowWhileIdle, isExactNotification from the exact-alarm check |
| LocalNotifications.update | OPT-OUT | schedule with the fixed id 3201 already replaces the pending alert and the delivered one (RESEARCH F5); a separate update call adds nothing |
| LocalNotifications.getPending | OPT-OUT | the meta restTimer row is the source of truth; reconcile cancels by the fixed id instead of listing pending alerts |
| LocalNotifications.registerActionTypes | OPT-OUT | the rest alert carries no action buttons in this phase; tapping it opens the session screen |
| LocalNotifications.cancel | INTEGRATE | 03-07: called before every schedule and on Skip, Finish, Discard and reconcile |
| LocalNotifications.cancelAll | OPT-OUT | one fixed alert id exists; cancelling by id cannot touch any other notification |
| LocalNotifications.areEnabled | OPT-OUT | superseded by checkPermissions, which the adapter already uses for the display state |
| LocalNotifications.getDeliveredNotifications | OPT-OUT | nothing reads delivered alerts; the in-app end state comes from the meta row |
| LocalNotifications.removeDeliveredNotifications | OPT-OUT | removeDeliveredNotificationsById covers the single fixed id without first reading the delivered list |
| LocalNotifications.removeDeliveredNotificationsById | INTEGRATE | 03-07: removes a delivered Rest over alert on Skip, Finish, Discard and reconcile |
| LocalNotifications.removeAllDeliveredNotifications | OPT-OUT | only one alert id exists; removing all could clear notifications the app does not own |
| LocalNotifications.getByIds | OPT-OUT | alert state is read from the meta row and the permission checks, not from the plugin's notification store |
| LocalNotifications.getAll | OPT-OUT | alert state is read from the meta row and the permission checks, not from the plugin's notification store |
| LocalNotifications.createChannel | INTEGRATE | 03-07: rest-timer-v1, importance 4, vibration on, silent sound rest_silent.wav (CONTEXT) |
| LocalNotifications.deleteChannel | OPT-OUT | rest-timer-v1 is the first channel version; deleting a channel is only needed when a later -v2 replaces it (CONTEXT) |
| LocalNotifications.listChannels | OPT-OUT | channel settings are checked on the device checklist (03-MANUAL-TESTS); the app never reads them back |
| LocalNotifications.checkPermissions | INTEGRATE | 03-07 status and schedule guard; 03-09 offer and Settings row |
| LocalNotifications.requestPermissions | INTEGRATE | 03-09: Turn on alerts in the one-time offer and in Settings |
| LocalNotifications.checkExactNotificationSetting | INTEGRATE | 03-07: sets isExactNotification; 03-09 exact-alarm offer and Settings row |
| LocalNotifications.changeExactNotificationSetting | INTEGRATE | 03-09: Open settings in the exact-alarm offer and in Settings |
| LocalNotifications.addListener.localNotificationActionPerformed | INTEGRATE | 03-07: a tap on the alert navigates to /session; the listener is removed through its own handle |
| LocalNotifications.addListener.localNotificationReceived | OPT-OUT | an alert arriving in the foreground needs no handling; the in-app rest bar already shows the end state |
| LocalNotifications.removeAllListeners | OPT-OUT | the single tap listener is removed through its own handle on unmount |

## @capacitor-community/keep-awake 8.0.1 (Android keep-awake: 03-02, 03-11)

| capability | decision | reason |
|---|---|---|
| KeepAwake.keepAwake | INTEGRATE | 03-02 keepAwake.acquire while a session is active and the setting is on |
| KeepAwake.allowSleep | INTEGRATE | 03-02 keepAwake.release on Finish, Discard, background and setting off |
| KeepAwake.isSupported | OPT-OUT | always resolves true on Android (RESEARCH F10); availability is checked with Capacitor.isPluginAvailable instead |
| KeepAwake.isKeptAwake | OPT-OUT | the adapter tracks its own acquired state; reading the window flag back adds a bridge call with no use |

## @capacitor/haptics 9.0.0 (rest end vibration: 03-03; installed by 02-12)

| capability | decision | reason |
|---|---|---|
| Haptics.vibrate | INTEGRATE | 03-03 hapticRestEnd: one 400 ms vibration at a visible rest end with no native alert; falls back to navigator.vibrate(400) when the plugin is missing or rejects |
| Haptics.impact | INTEGRATE | integrated in Phase 2 (set logged); unchanged here |
| Haptics.selectionStart | INTEGRATE | integrated in Phase 2 (wheel); unchanged here |
| Haptics.selectionChanged | INTEGRATE | integrated in Phase 2 (wheel); unchanged here |
| Haptics.selectionEnd | INTEGRATE | integrated in Phase 2 (wheel); unchanged here |
| Haptics.notification | OPT-OUT | rest end uses one 400 ms vibration (CONTEXT); no success or warning pattern is used anywhere in the app |

## Web Notifications API (web rest alert adapter: 03-07, 03-09)

| capability | decision | reason |
|---|---|---|
| Notification.permission | INTEGRATE | 03-07 createWebRestAlerts.status; default maps to prompt |
| Notification.requestPermission | INTEGRATE | 03-09 Turn on alerts on web, called from the click handler |
| ServiceWorkerRegistration.showNotification | INTEGRATE | 03-07: at endsAt with the page hidden and permission granted, tag rest-timer; best effort |
| Notification.constructor | OPT-OUT | new Notification() throws on Android Chrome; the adapter uses the service-worker registration instead (RESEARCH) |
| ServiceWorkerRegistration.getNotifications | OPT-OUT | the tag rest-timer makes the next alert replace the last; web alerts are best effort only (RESEARCH) |
| ServiceWorker.notificationclick | OPT-OUT | the generated service worker is not customised in this phase; a web alert tap uses browser default handling |

## Screen Wake Lock API (web keep-awake and Android fallback: 03-02)

| capability | decision | reason |
|---|---|---|
| WakeLock.request.screen | INTEGRATE | 03-02 keepAwake web path and Android fallback until the plugin is installed |
| WakeLockSentinel.release | INTEGRATE | 03-02 keepAwake.release |
| WakeLockSentinel.released | INTEGRATE | 03-02: skip a new request while an unreleased sentinel is held |
| WakeLockSentinel.onrelease | OPT-OUT | re-acquire is driven by visibilitychange (CONTEXT), so the sentinel release event is not needed |

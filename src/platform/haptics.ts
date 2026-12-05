import { Capacitor, registerPlugin } from '@capacitor/core';

// Haptic feedback for the wheels, for a logged set and for the end of a rest. Fire and forget:
// every function returns at once, never throws, and nothing the user logs ever depends on a haptic
// call succeeding.
//   web: navigator.vibrate (a 5 ms tick per centred-value change, 10 ms when a set is logged,
//   400 ms when a rest ends)
//   Android: the Capacitor Haptics selection calls (selectionStart / selectionChanged /
//   selectionEnd), a light impact and a 400 ms vibrate. The native plugin is installed in plan
//   02-12; until then the calls reject with UNIMPLEMENTED and are swallowed here. The rest-end
//   vibration is the one that must not be lost, so it falls back to navigator.vibrate when the
//   plugin is not available or its call fails.

const TICK_MIN_GAP_MS = 30;
const TICK_VIBRATE_MS = 5;
const LOGGED_VIBRATE_MS = 10;
const REST_END_VIBRATE_MS = 400;

// The plugin methods of @capacitor/haptics. registerPlugin needs no npm import.
interface HapticsNative {
  selectionStart(): Promise<void>;
  selectionChanged(): Promise<void>;
  selectionEnd(): Promise<void>;
  impact(options: { style: 'LIGHT' }): Promise<void>;
  vibrate(options: { duration: number }): Promise<void>;
}

const native = registerPlugin<HapticsNative>('Haptics');

let lastTickAt = Number.NEGATIVE_INFINITY;
let reportedFailure = false;

/** Logs the error name once (never the message), then stays quiet. */
function reportOnce(error: unknown) {
  if (reportedFailure) {
    return;
  }
  reportedFailure = true;
  console.warn('Haptics unavailable:', error instanceof Error ? error.name : 'UnknownError');
}

/** Runs a native call and swallows a synchronous throw or a rejection. */
function safely(call: () => Promise<void>) {
  try {
    call().catch(reportOnce);
  } catch (error) {
    reportOnce(error);
  }
}

function vibrate(ms: number) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch (error) {
    reportOnce(error);
  }
}

/** A finger went down on a wheel (native: selectionStart, so later ticks vibrate). */
export function hapticGestureStart() {
  if (Capacitor.isNativePlatform()) {
    safely(() => native.selectionStart());
  }
}

/** The centred value of a wheel changed. At most one tick per 30 ms. */
export function hapticTick() {
  const now = Date.now();
  if (now - lastTickAt < TICK_MIN_GAP_MS) {
    return;
  }
  lastTickAt = now;
  if (Capacitor.isNativePlatform()) {
    safely(() => native.selectionChanged());
  } else {
    vibrate(TICK_VIBRATE_MS);
  }
}

/** The wheel settled (native: selectionEnd). */
export function hapticGestureEnd() {
  if (Capacitor.isNativePlatform()) {
    safely(() => native.selectionEnd());
  }
}

/** A set was logged: one light impact. */
export function hapticLogged() {
  if (Capacitor.isNativePlatform()) {
    safely(() => native.impact({ style: 'LIGHT' }));
  } else {
    vibrate(LOGGED_VIBRATE_MS);
  }
}

/**
 * The rest ended while the app is open: one 400 ms vibration. On Android the Haptics plugin is
 * used; when it is not available, or its call throws or rejects, navigator.vibrate takes over so
 * the rest end is never silently lost (it only acts where the app holds the VIBRATE permission).
 * Unlike the helpers above this does not use `safely`, because it needs the rejection to trigger
 * the fallback. It still returns at once and never throws.
 */
export function hapticRestEnd() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Haptics')) {
    vibrate(REST_END_VIBRATE_MS);
    return;
  }
  const fallBack = (error: unknown) => {
    reportOnce(error);
    vibrate(REST_END_VIBRATE_MS);
  };
  try {
    native.vibrate({ duration: REST_END_VIBRATE_MS }).catch(fallBack);
  } catch (error) {
    fallBack(error);
  }
}

import { backFallback } from './backButton';

/**
 * How many in-app history entries lie behind the current one. `window.history.length` cannot tell:
 * it counts every entry in the tab (pages before the app, forward entries too), so on a deep link
 * it is often above 1 and Back would leave the app. Each in-app navigation instead stamps the
 * entry it creates with its depth in `history.state`, and the stamp travels with the entry, so
 * going back or forward restores the right value. An entry the app did not create (a fresh launch,
 * a deep link, a hand-edited hash) has no stamp and reads as 0.
 */
const DEPTH_KEY = 'trainingInAppDepth';

/** The in-app depth of the current history entry; 0 when nothing in-app is behind it. */
export function inAppDepth(): number {
  const state: unknown = window.history.state;
  if (typeof state !== 'object' || state === null) return 0;
  const depth = (state as Record<string, unknown>)[DEPTH_KEY];
  return typeof depth === 'number' && Number.isInteger(depth) && depth > 0 ? depth : 0;
}

/**
 * The `history.state` for the entry an in-app navigation creates. A push goes one deeper than the
 * current entry; a replace keeps the current depth, because the entry behind it is unchanged.
 */
export function stateForNavigation(replace: boolean, extra?: unknown): Record<string, unknown> {
  const base = typeof extra === 'object' && extra !== null ? extra : {};
  return { ...base, [DEPTH_KEY]: replace ? inAppDepth() : inAppDepth() + 1 };
}

/**
 * Leaves a full-screen route the way the user came: one step back when an in-app entry is behind
 * it, else to the route's parent list (`backFallback`, the same table hardware Back uses) with the
 * route replaced, so a deep link never steps out of the app.
 */
export function leaveRoute(
  path: string,
  navigate: (to: string, options: { replace: true }) => void,
): void {
  if (inAppDepth() > 0) {
    window.history.back();
    return;
  }
  navigate(backFallback(path) ?? '/', { replace: true });
}

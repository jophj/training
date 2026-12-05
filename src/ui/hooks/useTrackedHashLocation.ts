import { useLocation } from 'wouter';
import { navigate as hashNavigate, useHashLocation } from 'wouter/use-hash-location';
import { leaveRoute, stateForNavigation } from '../../platform/inAppHistory';

type NavigateOptions = { replace?: boolean; state?: unknown };

/** Stable (module-level), so effects that hold it never re-run. */
function trackedNavigate(to: string, options: NavigateOptions = {}): void {
  hashNavigate(to, {
    ...options,
    state: stateForNavigation(options.replace === true, options.state),
  });
}

/**
 * The hash location hook the app routes with: `useHashLocation`, with every navigation stamping
 * the history entry it creates with its in-app depth (see `inAppHistory`).
 */
export const useTrackedHashLocation = Object.assign(
  (): [string, typeof trackedNavigate] => {
    const [path] = useHashLocation();
    return [path, trackedNavigate];
  },
  // The same link format as the hash hook: '#/path'.
  { hrefs: (href: string) => `#${href}` },
);

/**
 * The way out of a full-screen route: back to where it was opened from, else the route's parent
 * list. One implementation for every such screen.
 */
export function useLeave(): () => void {
  const [path, navigate] = useLocation();
  return () => leaveRoute(path, navigate);
}

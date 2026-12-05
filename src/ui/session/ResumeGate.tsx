import { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { db } from '../../db/schema';
import { loadActiveSessionView } from '../../db/sessionRepo';
import { isStale } from '../../domain/session/lifecycle';

// One check per page load. A module-level flag (not component state) so a remount, for example
// StrictMode's double effect, cannot route the user to /session a second time after they went
// back to Train on purpose.
let resumeChecked = false;

/** Test helper: lets the next ResumeGate mount run the once-per-load check again. */
export function resetResumeGateForTests(): void {
  resumeChecked = false;
}

const SESSION_PATH = '/session';

/**
 * Opens the app on the live session. Once per page load it reads the active session: when its
 * last activity is recent it replaces the current route with /session, so a reopen after a kill
 * or a locked phone lands on every logged set. It never finishes or discards anything and never
 * reloads the page (a reload mid-workout is what the service-worker prompt exists to avoid).
 * Renders nothing.
 */
export function ResumeGate() {
  const [location, navigate] = useLocation();
  // Refs: the check runs once, but must read the route and navigator current at the time the
  // database read resolves.
  const locationRef = useRef(location);
  locationRef.current = location;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    if (resumeChecked) return;
    resumeChecked = true;
    void loadActiveSessionView(db)
      .then((view) => {
        if (!view) return;
        const sets = view.cards.flatMap((card) => card.sets);
        if (isStale(view.session, sets, Date.now())) return;
        if (locationRef.current !== SESSION_PATH) {
          navigateRef.current(SESSION_PATH, { replace: true });
        }
      })
      .catch((error: unknown) => {
        // The error name only, never data. A failed check leaves the user on Train.
        console.warn('Resume check failed:', error instanceof Error ? error.name : 'Error');
      });
  }, []);

  return null;
}

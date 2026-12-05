import { Capacitor } from '@capacitor/core';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { Route, Router, Switch, useLocation } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { installBackButton } from '../platform/backButton';
import { TabLayout } from './components/TabLayout';
import { Session } from './screens/Session';
import { SessionDetail } from './screens/SessionDetail';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Train } from './screens/Train';
import { WorkoutEditor } from './screens/WorkoutEditor';
import { Workouts } from './screens/Workouts';
import { ResumeGate } from './session/ResumeGate';
import { SessionRuntime } from './session/SessionRuntime';

// Registers the service worker and shows the update prompt. Gated at build time
// (__PWA_ENABLED__ is false in android mode) and at run time (never inside the native app),
// so the Android bundle carries no service worker registration code (T-01-06).
const UpdatePrompt =
  __PWA_ENABLED__ && !Capacitor.isNativePlatform()
    ? lazy(() => import('./components/UpdatePrompt'))
    : null;

// Installs the one hardware-Back listener for the lifetime of the app (PLAT-03). The current route
// is read through a ref, so route changes do not reinstall the native listener.
function BackButtonBridge() {
  const [path] = useLocation();
  const pathRef = useRef(path);
  pathRef.current = path;

  useEffect(() => {
    let cancelled = false;
    let remove: (() => void) | undefined;
    void installBackButton(() => pathRef.current).then((remover) => {
      if (cancelled) remover();
      else remove = remover;
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  return null;
}

export function App() {
  return (
    <Router hook={useHashLocation}>
      <BackButtonBridge />
      <ResumeGate />
      <SessionRuntime />
      <Switch>
        <Route path="/settings" component={Settings} />
        <Route path="/session" component={Session} />
        <Route path="/workouts/new" component={WorkoutEditor} />
        <Route path="/workouts/:templateId" component={WorkoutEditor} />
        <Route path="/history/:sessionId" component={SessionDetail} />
        <Route>
          <TabLayout>
            <Switch>
              <Route path="/workouts" component={Workouts} />
              <Route path="/stats" component={Stats} />
              <Route component={Train} />
            </Switch>
          </TabLayout>
        </Route>
      </Switch>
      {UpdatePrompt ? (
        <Suspense fallback={null}>
          <UpdatePrompt />
        </Suspense>
      ) : null}
    </Router>
  );
}

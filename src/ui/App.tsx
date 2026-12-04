import { Capacitor } from '@capacitor/core';
import { lazy, Suspense } from 'react';
import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { TabLayout } from './components/TabLayout';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Train } from './screens/Train';
import { Workouts } from './screens/Workouts';

// Registers the service worker and shows the update prompt. Gated at build time
// (__PWA_ENABLED__ is false in android mode) and at run time (never inside the native app),
// so the Android bundle carries no service worker registration code (T-01-06).
const UpdatePrompt =
  __PWA_ENABLED__ && !Capacitor.isNativePlatform()
    ? lazy(() => import('./components/UpdatePrompt'))
    : null;

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Switch>
        <Route path="/settings" component={Settings} />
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

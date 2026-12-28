import { Capacitor } from '@capacitor/core';
import { Box } from '@chakra-ui/react';
import { type CSSProperties, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Route, Router, Switch, useLocation } from 'wouter';
import { installBackButton } from '../platform/backButton';
import { recapAfterFinish } from '../platform/inAppHistory';
import { TabLayout } from './components/TabLayout';
import { ScreenPreloader } from './data/ScreenPreloader';
import { useTrackedHashLocation } from './hooks/useTrackedHashLocation';
import { CustomExercises } from './screens/CustomExercises';
import { ExerciseHistory } from './screens/ExerciseHistory';
import { Session } from './screens/Session';
import { SessionDetail } from './screens/SessionDetail';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Train } from './screens/Train';
import { WorkoutEditor } from './screens/WorkoutEditor';
import { Workouts } from './screens/Workouts';
import { ResumeGate } from './session/ResumeGate';
import { SessionRuntime } from './session/SessionRuntime';
import { promptTop } from './theme/insets';

// Registers the service worker and shows the update prompt. Gated at build time
// (__PWA_ENABLED__ is false in android mode) and at run time (never inside the native app),
// so the Android bundle carries no service worker registration code (T-01-06).
const UpdatePrompt =
  __PWA_ENABLED__ && !Capacitor.isNativePlatform()
    ? lazy(() => import('./components/UpdatePrompt'))
    : null;

// Installs the one hardware-Back listener for the lifetime of the app (PLAT-03). The current route
// and the navigate function are read through refs, so route changes do not reinstall the native
// listener. 'replace-fallback' and 'replace-train' replace the route, so Back never stacks entries;
// the just-finished flag is read from history.state at press time.
function BackButtonBridge() {
  const [path, navigate] = useLocation();
  const pathRef = useRef(path);
  pathRef.current = path;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    let cancelled = false;
    let remove: (() => void) | undefined;
    void installBackButton(
      () => pathRef.current,
      (to) => navigateRef.current(to, { replace: true }),
      recapAfterFinish,
    ).then((remover) => {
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
  // The height of the update prompt while it shows, else 0.
  const [promptHeight, setPromptHeight] = useState(0);
  const inset =
    promptHeight > 0
      ? ({ '--app-inset-top': `calc(${promptTop} + ${promptHeight}px + 8px)` } as CSSProperties)
      : undefined;
  return (
    <Router hook={useTrackedHashLocation}>
      <BackButtonBridge />
      <ResumeGate />
      <SessionRuntime />
      <ScreenPreloader />
      <Box style={inset}>
        <Switch>
          <Route path="/settings" component={Settings} />
          <Route path="/settings/exercises" component={CustomExercises} />
          <Route path="/session" component={Session} />
          <Route path="/workouts/new" component={WorkoutEditor} />
          <Route path="/workouts/:templateId" component={WorkoutEditor} />
          <Route path="/history/:sessionId" component={SessionDetail} />
          <Route path="/exercises/:exerciseId" component={ExerciseHistory} />
          <Route>
            <TabLayout>
              <Switch>
                <Route path="/workouts" component={Workouts} />
                <Route path="/history" component={Workouts} />
                <Route path="/stats" component={Stats} />
                <Route component={Train} />
              </Switch>
            </TabLayout>
          </Route>
        </Switch>
      </Box>
      {UpdatePrompt ? (
        <Suspense fallback={null}>
          <UpdatePrompt onHeightChange={setPromptHeight} />
        </Suspense>
      ) : null}
    </Router>
  );
}

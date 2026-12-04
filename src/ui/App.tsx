import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { TabLayout } from './components/TabLayout';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Train } from './screens/Train';
import { Workouts } from './screens/Workouts';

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
    </Router>
  );
}

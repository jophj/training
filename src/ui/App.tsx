import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { Settings } from './screens/Settings';
import { Train } from './screens/Train';

export function App() {
  return (
    <Router hook={useHashLocation}>
      <Switch>
        <Route path="/settings" component={Settings} />
        <Route component={Train} />
      </Switch>
    </Router>
  );
}

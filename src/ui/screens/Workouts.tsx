import { useLocation } from 'wouter';
import { ScreenHeader } from '../components/ScreenHeader';
import { shellCopy } from '../copy/shell';
import { LOADING, useLiveData } from '../data/liveData';
import { activeSessionQuery, savedWorkoutsQuery } from '../data/queries';
import { HistoryList } from '../history/HistoryList';
import { SavedWorkoutList } from '../workouts/SavedWorkoutList';
import { WorkoutFileSection } from '../workouts/WorkoutFileSection';
import { WorkoutsSegments } from '../workouts/WorkoutsSegments';

/** The saved workouts and the file section under them, shown together once both can be. */
function SavedView() {
  const active = useLiveData(activeSessionQuery);
  const saved = useLiveData(savedWorkoutsQuery);
  if (active === LOADING || saved === LOADING) return null;
  return (
    <>
      <SavedWorkoutList />
      <WorkoutFileSection />
    </>
  );
}

export function Workouts() {
  const [location] = useLocation();
  const view = location === '/history' ? 'history' : 'saved';

  return (
    <>
      <ScreenHeader title={shellCopy.workouts.title} />
      <WorkoutsSegments value={view} />
      {view === 'history' ? <HistoryList /> : <SavedView />}
    </>
  );
}

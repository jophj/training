import { useLocation } from 'wouter';
import { ScreenHeader } from '../components/ScreenHeader';
import { shellCopy } from '../copy/shell';
import { HistoryList } from '../history/HistoryList';
import { SavedWorkoutList } from '../workouts/SavedWorkoutList';
import { WorkoutFileSection } from '../workouts/WorkoutFileSection';
import { WorkoutsSegments } from '../workouts/WorkoutsSegments';

export function Workouts() {
  const [location] = useLocation();
  const view = location === '/history' ? 'history' : 'saved';

  return (
    <>
      <ScreenHeader title={shellCopy.workouts.title} />
      <WorkoutsSegments value={view} />
      {view === 'history' ? (
        <HistoryList />
      ) : (
        <>
          <SavedWorkoutList />
          <WorkoutFileSection />
        </>
      )}
    </>
  );
}

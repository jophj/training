import { ScreenHeader } from '../components/ScreenHeader';
import { shellCopy } from '../copy/shell';

export function Workouts() {
  return (
    <>
      <ScreenHeader title={shellCopy.workouts.title} />
      <section className="card">
        <p className="muted">{shellCopy.workouts.empty}</p>
      </section>
    </>
  );
}

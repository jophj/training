import { shellCopy } from '../copy/shell';

export function Workouts() {
  return (
    <>
      <h1>{shellCopy.workouts.title}</h1>
      <section className="card">
        <p className="muted">{shellCopy.workouts.empty}</p>
      </section>
    </>
  );
}

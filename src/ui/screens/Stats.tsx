import { shellCopy } from '../copy/shell';

export function Stats() {
  return (
    <>
      <h1>{shellCopy.stats.title}</h1>
      <section className="card">
        <p className="muted">{shellCopy.stats.empty}</p>
      </section>
    </>
  );
}

import { ScreenHeader } from '../components/ScreenHeader';
import { shellCopy } from '../copy/shell';

export function Stats() {
  return (
    <>
      <ScreenHeader title={shellCopy.stats.title} />
      <section className="card">
        <p className="muted">{shellCopy.stats.empty}</p>
      </section>
    </>
  );
}

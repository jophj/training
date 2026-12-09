// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { BODYWEIGHT_SETTING_KEY } from '../../db/settingsRepo';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { formatSessionDate, volumeCopy } from '../copy/volume';
import { render } from '../test/render';

// The summary card's comparison with the session before it (06-03, D-01, D-05, D-06, D-09, A5).

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
}));

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'Test Bench',
  nameKey: 'test bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START_A = Date.UTC(2026, 11, 1, 18, 5);
const START_B = START_A + 2 * DAY;

function sessionOf(id: string, startedAt: number, minutes: number, patch: Partial<Session> = {}) {
  const day = new Date(startedAt).toISOString().slice(0, 10);
  const session: Session = {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + minutes * MINUTE,
    localDate: day,
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
  return session;
}

/** Seeds one set per entry of `rirHalves` (each a normal 8 x 80 kg set), or `{ kind }` patches. */
async function seedRirSets(
  sessionId: string,
  startedAt: number,
  rows: readonly (number | { rirHalves: number; kind: SetEntry['kind'] })[],
  exercise: Exercise = BENCH,
  weightCentikg = 8000,
) {
  await db.sessionExercises.put({
    id: `${sessionId}-${exercise.id}`,
    sessionId,
    exerciseId: exercise.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  const sets: SetEntry[] = rows.map((row, index) => ({
    id: `${sessionId}-s${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exercise.id}`,
    exerciseId: exercise.id,
    index,
    kind: typeof row === 'number' ? 'normal' : row.kind,
    weightCentikg,
    reps: 8,
    rirHalves: typeof row === 'number' ? row : row.rirHalves,
    loggedAt: startedAt + (index + 1) * MINUTE,
  }));
  await db.sets.bulkPut(sets);
}

async function seedSets(sessionId: string, startedAt: number, count: number) {
  await seedRirSets(
    sessionId,
    startedAt,
    Array.from({ length: count }, () => 2),
  );
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
      ]);
    },
  );
}

describe('Recap comparison line (06-03)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('compares with the earlier session of the same label and opens its recap', async () => {
    await db.sessions.bulkPut([sessionOf('A', START_A, 20), sessionOf('B', START_B, 35)]);
    await seedSets('A', START_A, 1);
    await seedSets('B', START_B, 2);
    window.location.hash = '#/history/B';
    render(<App />);

    const dateA = formatSessionDate('2026-12-01');
    const link = await screen.findByRole('link', {
      name: recapCopy.comparison.linkLabel('Push', dateA),
    });
    expect(link.getAttribute('href')).toMatch(/#\/history\/A$/);
    const text = link.textContent ?? '';
    expect(text).toContain(recapCopy.comparison.volume(640));
    expect(text).toContain(recapCopy.comparison.sets(1));
    expect(text).toContain(recapCopy.comparison.minutes(15));
    expect(text).toContain(recapCopy.comparison.vs('Push', dateA).trim());

    fireEvent.click(link);

    expect(await screen.findByText(recapCopy.comparison.first('Push'))).toBeTruthy();
    expect(window.location.hash).toBe('#/history/A');
  });

  it('a later session never becomes the baseline of an earlier recap', async () => {
    await db.sessions.bulkPut([sessionOf('A', START_A, 20), sessionOf('B', START_B, 35)]);
    await seedSets('A', START_A, 1);
    await seedSets('B', START_B, 2);
    window.location.hash = '#/history/A';
    render(<App />);

    expect(await screen.findByText(recapCopy.comparison.first('Push'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Open the Push session/ })).toBeNull();
  });

  it('writes a decrease with U+2212 and no change as 0', async () => {
    await db.sessions.bulkPut([sessionOf('A', START_A, 40), sessionOf('B', START_B, 40)]);
    await seedSets('A', START_A, 3);
    await seedSets('B', START_B, 2);
    window.location.hash = '#/history/B';
    render(<App />);

    const link = await screen.findByRole('link', { name: /^Open the Push session/ });
    // 3 sets of 640 kg against 2 sets of 640 kg: −640 kg, −1 set, same length.
    expect(link.textContent).toContain('−640 kg');
    expect(link.textContent).toContain('−1 set');
    expect(link.textContent).toContain('0 min');
    expect(link.textContent).not.toContain('-');
  });

  it('shows no comparison line for an unlabeled session', async () => {
    await db.sessions.bulkPut([
      sessionOf('A', START_A, 20, { label: '', labelKey: '' }),
      sessionOf('B', START_B, 20, { label: '', labelKey: '' }),
    ]);
    await seedSets('A', START_A, 1);
    await seedSets('B', START_B, 1);
    window.location.hash = '#/history/B';
    render(<App />);

    expect(await screen.findByRole('group', { name: 'Volume 640 kg' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Open the .* session of/ })).toBeNull();
    expect(screen.queryByText(/^First .* session$/)).toBeNull();
  });
});

describe('Recap average RIR row (06-08)', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it("shows the session's mean RIR next to the baseline session's", async () => {
    await db.sessions.bulkPut([sessionOf('A', START_A, 20), sessionOf('B', START_B, 35)]);
    // A: RIR 2 and 1.5 (halves 4 and 3) is 1.75, shown 1.8. B: RIR 1 and 2 is 1.5.
    await seedRirSets('A', START_A, [4, 3]);
    await seedRirSets('B', START_B, [2, 4]);
    window.location.hash = '#/history/B';
    render(<App />);

    const row = await screen.findByRole('group', { name: 'Average RIR 1.5, was 1.8' });
    expect(row.textContent).toContain('1.5');
    expect(row.textContent).toContain('was 1.8');

    cleanup();
    window.location.hash = '#/history/A';
    render(<App />);

    expect(await screen.findByRole('group', { name: 'Average RIR 1.8' })).toBeTruthy();
  });

  it("shows no 'was' when the baseline has no countable set", async () => {
    await db.sessions.bulkPut([sessionOf('A', START_A, 20), sessionOf('B', START_B, 35)]);
    await seedRirSets('A', START_A, [{ rirHalves: 0, kind: 'warmup' }]);
    await seedRirSets('B', START_B, [2, 4]);
    window.location.hash = '#/history/B';
    render(<App />);

    const row = await screen.findByRole('group', { name: 'Average RIR 1.5' });
    expect(row.textContent).not.toContain('was');
  });

  it('has no Average RIR row for a warm-up-only session', async () => {
    await db.sessions.put(sessionOf('A', START_A, 20));
    await seedRirSets('A', START_A, [{ rirHalves: 0, kind: 'warmup' }]);
    window.location.hash = '#/history/A';
    render(<App />);

    expect(await screen.findByRole('group', { name: /^Volume / })).toBeTruthy();
    expect(screen.queryByRole('group', { name: /^Average RIR/ })).toBeNull();
  });
});

describe('Recap bodyweight note (06-08)', () => {
  const PULL_UP: Exercise = {
    ...BENCH,
    id: 'test:pullup',
    name: 'Test Pull-up',
    nameKey: 'test pull-up',
    loadType: 'bodyweight',
  };

  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, PULL_UP]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await db.settings.delete(BODYWEIGHT_SETTING_KEY);
    await clearTables();
  });

  it('shows the note when a bodyweight set has no bodyweight in force, and not once it is set', async () => {
    await db.sessions.put(sessionOf('A', START_A, 20));
    await seedRirSets('A', START_A, [2], PULL_UP, 0);
    window.location.hash = '#/history/A';
    render(<App />);

    expect(await screen.findByText(volumeCopy.session.bodyweightMissing)).toBeTruthy();

    cleanup();
    await db.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: 8000 });
    render(<App />);

    expect(await screen.findByRole('group', { name: /^Volume / })).toBeTruthy();
    expect(screen.queryByText(volumeCopy.session.bodyweightMissing)).toBeNull();
  });

  it('keeps the card order: figures, comparison, Average RIR, bodyweight note, From workout', async () => {
    await db.templates.put({
      id: 'T',
      name: 'Push day',
      label: 'Push',
      labelKey: 'push',
      slots: [],
      createdAt: 1,
      updatedAt: 1,
    });
    await db.sessions.bulkPut([
      sessionOf('A', START_A, 20),
      sessionOf('B', START_B, 35, { sourceTemplateId: 'T' }),
    ]);
    await seedRirSets('A', START_A, [4]);
    await seedRirSets('B', START_B, [2], PULL_UP, 0);
    window.location.hash = '#/history/B';
    render(<App />);

    const volume = await screen.findByRole('group', { name: /^Volume / });
    const comparison = await screen.findByRole('link', { name: /^Open the Push session/ });
    const average = await screen.findByRole('group', { name: /^Average RIR/ });
    const note = await screen.findByText(volumeCopy.session.bodyweightMissing);
    const from = await screen.findByText(historyCopy.detail.fromWorkout('Push day'));
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(volume, comparison)).toBe(true);
    expect(follows(comparison, average)).toBe(true);
    expect(follows(average, note)).toBe(true);
    expect(follows(note, from)).toBe(true);
  });
});

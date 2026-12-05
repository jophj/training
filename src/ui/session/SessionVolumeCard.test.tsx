// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { loadSessionView } from '../../db/sessionRepo';
import { App } from '../App';
import { render } from '../test/render';
import { SessionVolumeCard } from './SessionVolumeCard';

const PRESS: Exercise = {
  id: 'test:press',
  name: 'Test Press',
  nameKey: 'test press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

function session(id: string, patch: Partial<Session>): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: Date.parse('2026-11-30T10:00:00'),
    endedAt: Date.parse('2026-11-30T11:00:00'),
    localDate: '2026-11-30',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

let setCounter = 0;

function set(
  sessionId: string,
  weightKg: number,
  reps: number,
  kind: SetEntry['kind'] = 'normal',
  exerciseId = PRESS.id,
): SetEntry {
  setCounter += 1;
  return {
    id: `s${setCounter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-se0`,
    exerciseId,
    index: setCounter,
    weightCentikg: Math.round(weightKg * 100),
    reps,
    rirHalves: 2,
    kind,
    loggedAt:
      (sessionId === 'live' ? Date.now() - 300_000 : Date.parse('2026-11-30T10:30:00')) +
      setCounter,
  };
}

async function seedSessionExercise(sessionId: string, exerciseId = PRESS.id) {
  await db.sessionExercises.put({
    id: `${sessionId}-se0`,
    sessionId,
    exerciseId,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
}

/** A finished 'Push' session: seven 100 kg x 10 sets and one 85 kg x 10 set (7,850 kg) plus a warm-up. */
async function seedFinishedPush() {
  await db.sessions.put(session('last', {}));
  await seedSessionExercise('last');
  const sets = [
    ...Array.from({ length: 7 }, () => set('last', 100, 10)),
    set('last', 85, 10),
    set('last', 40, 10, 'warmup'),
  ];
  await db.sets.bulkPut(sets);
}

/** The active session: six 100 kg x 10 sets and one 42 kg x 10 set (6,420 kg). */
async function seedActivePush(label = 'Push', labelKey = 'push') {
  await db.sessions.put(
    session('live', {
      label,
      labelKey,
      status: 'active',
      startedAt: Date.now() - 600_000,
      endedAt: null,
      localDate: '2026-12-05',
    }),
  );
  await seedSessionExercise('live');
  await db.sets.bulkPut([
    ...Array.from({ length: 6 }, () => set('live', 100, 10)),
    set('live', 42, 10),
  ]);
}

/** A finished 'Push' session whose only card is `exerciseId`, with the given sets. */
async function seedFinishedWith(exerciseId: string, sets: readonly SetEntry[]) {
  await db.sessions.put(session('last', {}));
  await seedSessionExercise('last', exerciseId);
  await db.sets.bulkPut([...sets]);
}

/** The active 'Push' session whose only card is `exerciseId`, with the given sets. */
async function seedActiveWith(exerciseId: string, sets: readonly SetEntry[]) {
  await db.sessions.put(
    session('live', {
      status: 'active',
      startedAt: Date.now() - 600_000,
      endedAt: null,
      localDate: '2026-12-05',
    }),
  );
  await seedSessionExercise('live', exerciseId);
  await db.sets.bulkPut([...sets]);
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.bodyweights],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.bodyweights.clear(),
      ]);
    },
  );
}

describe('Session volume card (SESS-05)', () => {
  beforeEach(async () => {
    setCounter = 0;
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    // Only Date is faked: the year of "now" decides whether a date shows its year, while the
    // live queries and the render keep real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
  });

  afterEach(async () => {
    vi.useRealTimers();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('compares the active session with the last finished session of the same label', async () => {
    await seedFinishedPush();
    await seedActivePush(' push ');
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(within(card).getByText('Volume vs last Push')).toBeTruthy();
    expect(within(card).getByText('Mon 30 Nov')).toBeTruthy();
    expect(within(card).getByText('6,420')).toBeTruthy();
    expect(within(card).getByText('/ 7,850 kg')).toBeTruthy();
    expect(within(card).getByText('1,430 to go')).toBeTruthy();
  });

  it('shows the no-baseline state for the first session of a label', async () => {
    await seedActivePush();
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(within(card).getByText('Session volume')).toBeTruthy();
    expect(within(card).getByText('6,420 kg')).toBeTruthy();
    expect(within(card).getByText('No earlier Push session to compare.')).toBeTruthy();
    expect(within(card).queryByText(/to go/)).toBeNull();
  });

  it('says to add a label for an unlabeled session and never compares it', async () => {
    await db.sessions.put(session('last-unlabeled', { label: '', labelKey: '' }));
    await seedSessionExercise('last-unlabeled');
    await db.sets.bulkPut([set('last-unlabeled', 100, 10)]);
    await seedActivePush('', '');
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(
      within(card).getByText(
        'Add a label from the session menu to compare with an earlier session.',
      ),
    ).toBeTruthy();
    expect(within(card).queryByText(/Volume vs last/)).toBeNull();
  });

  it('draws the bar with the marker at 87.5% and the fill at 71.56% for 6,420 of 7,850 kg', async () => {
    await seedFinishedPush();
    await seedActivePush();
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    const marker = within(card).getByTestId('volume-bar-marker');
    const fill = within(card).getByTestId('volume-bar-fill');
    expect(marker.style.left).toBe('87.5%');
    expect(fill.style.width).toBe('71.56%');
  });

  it('keeps the kg to go readable to assistive technology', async () => {
    await seedFinishedPush();
    await seedActivePush();
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(within(card).getByLabelText('1,430 kg to go')).toBeTruthy();
  });

  it('shows the surplus as +n once the total passes last time', async () => {
    await seedFinishedWith(PRESS.id, [set('last', 100, 10)]);
    await seedActiveWith(PRESS.id, [set('live', 100, 11)]);
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(within(card).getByText('+100')).toBeTruthy();
    expect(within(card).getByLabelText('100 kg more than last Push')).toBeTruthy();
  });

  describe('bodyweight (EXER-04)', () => {
    const PULL: Exercise = {
      ...PRESS,
      id: 'test:pull',
      name: 'Test Pull-up',
      nameKey: 'test pull-up',
      loadType: 'bodyweight',
    };

    beforeEach(async () => {
      await db.exercises.put(PULL);
    });

    it('says so when a bodyweight exercise has sets and no bodyweight is recorded', async () => {
      await seedFinishedWith(PULL.id, [set('last', 10, 8, 'normal', PULL.id)]);
      await seedActiveWith(PULL.id, [set('live', 10, 10, 'normal', PULL.id)]);
      render(<App />);

      const card = await screen.findByRole('region', { name: 'Session volume' });
      expect(
        within(card).getByText('Bodyweight not set. Bodyweight sets count added load only.'),
      ).toBeTruthy();
      expect(within(card).getByText('/ 80 kg')).toBeTruthy();
    });

    it('adds the bodyweight on or before each session date to its sets', async () => {
      await db.bodyweights.put({
        id: 'bw',
        measuredAt: Date.parse('2026-11-20T08:00:00Z'),
        weightCentikg: 8_200,
      });
      // Last: (82 + 10) kg x 8 reps x 2 sets = 1,472 kg. Now: (82 + 0) kg x 10 reps = 820 kg.
      await seedFinishedWith(PULL.id, [
        set('last', 10, 8, 'normal', PULL.id),
        set('last', 10, 8, 'normal', PULL.id),
      ]);
      await seedActiveWith(PULL.id, [set('live', 0, 10, 'normal', PULL.id)]);
      render(<App />);

      const card = await screen.findByRole('region', { name: 'Session volume' });
      expect(within(card).getByText('820')).toBeTruthy();
      expect(within(card).getByText('/ 1,472 kg')).toBeTruthy();
      expect(within(card).getByText('652 to go')).toBeTruthy();
      expect(within(card).queryByText(/Bodyweight not set/)).toBeNull();
    });
  });

  it('shows the numbers and no bar when the baseline total is 0 kg', async () => {
    await seedFinishedWith(PRESS.id, [set('last', 0, 10)]);
    await seedActiveWith(PRESS.id, [set('live', 100, 10)]);
    render(<App />);

    const card = await screen.findByRole('region', { name: 'Session volume' });
    expect(within(card).getByText('/ 0 kg')).toBeTruthy();
    expect(within(card).getByText('+1,000')).toBeTruthy();
    expect(within(card).queryByTestId('volume-bar-fill')).toBeNull();
  });

  describe('loading and failure', () => {
    it('renders nothing until the query has answered', async () => {
      await seedFinishedPush();
      await seedActivePush();
      const view = await loadSessionView(db, 'live');
      if (view === null) throw new Error('seeded session missing');
      // A baseline read that never answers keeps the live query on its default.
      vi.spyOn(db.sets, 'where').mockReturnValue({
        equals: () => ({ toArray: () => new Promise<never>(() => {}) }),
      } as unknown as ReturnType<typeof db.sets.where>);

      const { container } = render(<SessionVolumeCard view={view} />);
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(container.querySelector('section')).toBeNull();
      expect(screen.queryByText(/No earlier/)).toBeNull();
      vi.restoreAllMocks();
    });

    it('shows the error line when the query throws', async () => {
      await seedFinishedPush();
      await seedActivePush();
      const view = await loadSessionView(db, 'live');
      if (view === null) throw new Error('seeded session missing');
      vi.spyOn(db.sets, 'where').mockImplementation(() => {
        throw new Error('read failed');
      });

      render(<SessionVolumeCard view={view} />);

      expect(
        await screen.findByText('Volume could not be calculated. Reopen the session to retry.'),
      ).toBeTruthy();
      vi.restoreAllMocks();
    });
  });
});

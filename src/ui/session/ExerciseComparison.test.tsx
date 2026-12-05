// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { render } from '../test/render';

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
    ...patch,
  };
}

let setCounter = 0;

/** A set of `sessionId`'s card for `exerciseId`; `rir` is in whole reps and may be fractional. */
function set(
  sessionId: string,
  weightKg: number,
  reps: number,
  rir: number,
  kind: SetEntry['kind'] = 'normal',
  exerciseId = BENCH.id,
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
    rirHalves: Math.round(rir * 2),
    kind,
    loggedAt:
      (sessionId === 'live' ? Date.now() - 300_000 : Date.parse('2026-11-30T10:30:00')) +
      setCounter,
  };
}

async function seedFinished(exerciseId: string, sets: readonly SetEntry[]) {
  await db.sessions.put(session('last', {}));
  await db.sessionExercises.put({
    id: 'last-se0',
    sessionId: 'last',
    exerciseId,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await db.sets.bulkPut([...sets]);
}

async function seedActive(exerciseId: string, sets: readonly SetEntry[]) {
  await db.sessions.put(
    session('live', {
      status: 'active',
      startedAt: Date.now() - 600_000,
      endedAt: null,
      localDate: '2026-12-05',
    }),
  );
  await db.sessionExercises.put({
    id: 'live-se0',
    sessionId: 'live',
    exerciseId,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await db.sets.bulkPut([...sets]);
}

/** Last time 80x8 RIR 2, 80x8 RIR 1, 80x7 RIR 0.5, 77.5x6 RIR 0 (2,305 kg). */
const LAST_BENCH = () => [
  set('last', 80, 8, 2),
  set('last', 80, 8, 1),
  set('last', 80, 7, 0.5),
  set('last', 77.5, 6, 0),
];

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

describe('Exercise card comparison (LOG-04)', () => {
  beforeEach(async () => {
    setCounter = 0;
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(BENCH);
    // Only Date is faked so dates carry no year; live queries and rendering keep real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
  });

  afterEach(async () => {
    vi.useRealTimers();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  /** The comparison slot of the expanded card; the session volume card repeats the same numbers. */
  async function slot(lastLine: string): Promise<HTMLElement> {
    const line = await screen.findByText(lastLine);
    const element = line.parentElement;
    if (element === null) throw new Error('comparison slot missing');
    return element;
  }

  it("shows last time's date and set count and the volume still to go", async () => {
    await seedFinished(BENCH.id, LAST_BENCH());
    await seedActive(BENCH.id, [set('live', 80, 8, 2), set('live', 82.5, 8, 1)]);
    render(<App />);

    const card = within(await slot('Last: Mon 30 Nov \u00b7 4 sets'));
    expect(card.getByText('1,300')).toBeTruthy();
    expect(card.getByText('/ 2,305 kg')).toBeTruthy();
    expect(card.getByText('1,005 to go')).toBeTruthy();
    expect(card.getByLabelText('1,005 kg to go')).toBeTruthy();
  });

  it('draws the small bar with the marker at 87.5% of the track', async () => {
    await seedFinished(BENCH.id, LAST_BENCH());
    await seedActive(BENCH.id, [set('live', 80, 8, 2), set('live', 82.5, 8, 1)]);
    render(<App />);

    const card = within(await slot('Last: Mon 30 Nov \u00b7 4 sets'));
    expect(card.getByTestId('volume-bar-marker').style.left).toBe('87.5%');
    expect(card.getByTestId('volume-bar-fill').style.width).toBe('49.35%');
  });
});

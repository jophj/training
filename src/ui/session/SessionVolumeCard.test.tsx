// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { render } from '../test/render';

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
});

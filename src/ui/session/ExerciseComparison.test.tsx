// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { bodyweightCopy } from '../copy/bodyweight';
import { sessionCopy } from '../copy/session';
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
    durationSeconds: null,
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

  describe('top set e1RM', () => {
    const DASH = '\u2014';

    it('shows this session and last time with the signed difference', async () => {
      await seedFinished(BENCH.id, LAST_BENCH());
      await seedActive(BENCH.id, [set('live', 80, 8, 2), set('live', 82.5, 8, 1)]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov \u00b7 4 sets'));
      expect(card.getByText('Top set e1RM')).toBeTruthy();
      expect(card.getByText('107.3')).toBeTruthy();
      expect(card.getByText('/ 106.7 kg')).toBeTruthy();
      expect(card.getByText('+0.6')).toBeTruthy();
    });

    it('reads a dash and no difference when this session has no eligible set', async () => {
      await seedFinished(BENCH.id, LAST_BENCH());
      await seedActive(BENCH.id, [set('live', 60, 5, 4, 'warmup')]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov \u00b7 4 sets'));
      expect(card.getByText('Top set e1RM')).toBeTruthy();
      expect(card.getByText(DASH)).toBeTruthy();
      expect(card.getByText('/ 106.7 kg')).toBeTruthy();
      expect(card.queryByText(/^[+\u2212]?\d+\.\d$/)).toBeNull();
    });

    it('reads a dash for last time when last time has no eligible set', async () => {
      await seedFinished(BENCH.id, [set('last', 60, 5, 4, 'warmup')]);
      await seedActive(BENCH.id, [set('live', 82.5, 8, 1)]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov \u00b7 0 sets'));
      expect(card.getByText('107.3')).toBeTruthy();
      expect(card.getByText(`/ ${DASH} kg`)).toBeTruthy();
      expect(card.queryByText(/^[+\u2212]\d/)).toBeNull();
    });

    it('is absent when neither side has an eligible set', async () => {
      await seedFinished(BENCH.id, [set('last', 60, 5, 4, 'warmup')]);
      await seedActive(BENCH.id, [set('live', 60, 5, 4, 'warmup')]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov \u00b7 0 sets'));
      expect(card.queryByText('Top set e1RM')).toBeNull();
    });

    it('uses the bodyweight of each session own date for a bodyweight exercise', async () => {
      const PULL: Exercise = {
        ...BENCH,
        id: 'test:pull',
        name: 'Test Pull-up',
        nameKey: 'test pull-up',
        loadType: 'bodyweight',
      };
      await db.exercises.put(PULL);
      await db.bodyweights.bulkPut([
        { id: 'bw1', measuredAt: Date.parse('2026-11-20T08:00:00Z'), weightCentikg: 8_000 },
        { id: 'bw2', measuredAt: Date.parse('2026-12-01T08:00:00Z'), weightCentikg: 8_200 },
      ]);
      // Last time (80 kg): (80 + 10) x (1 + 8/30) = 114.0. Now (82 kg): (82 + 10) x (1 + 8/30) = 116.5.
      await seedFinished(PULL.id, [set('last', 10, 8, 0, 'normal', PULL.id)]);
      await seedActive(PULL.id, [set('live', 10, 8, 0, 'normal', PULL.id)]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov \u00b7 1 set'));
      expect(card.getByText('116.5')).toBeTruthy();
      expect(card.getByText('/ 114.0 kg')).toBeTruthy();
      expect(card.getByText('+2.5')).toBeTruthy();
    });
  });

  describe('a bodyweight exercise with no bodyweight entry (IN-02)', () => {
    const DASH = '—';
    const PULL: Exercise = {
      ...BENCH,
      id: 'test:pull',
      name: 'Test Pull-up',
      nameKey: 'test pull-up',
      loadType: 'bodyweight',
    };

    it('reads a dash, not 0 kg or 0.0, for bare bodyweight sets with no earlier session', async () => {
      await db.exercises.put(PULL);
      await seedActive(PULL.id, [set('live', 0, 8, 0, 'normal', PULL.id)]);
      render(<App />);

      const card = within(await slot('No earlier sets for this exercise.'));
      expect(card.getByText(`${DASH} kg`)).toBeTruthy();
      expect(card.queryByText('0 kg')).toBeNull();
      expect(card.queryByText('0.0')).toBeNull();
      expect(card.queryByText('Top set e1RM')).toBeNull();
      expect(card.getByText(bodyweightCopy.card.notSet)).toBeTruthy();
    });

    it('reads a dash for the e1RM side that came from a zero load, with no difference', async () => {
      await db.exercises.put(PULL);
      await seedFinished(PULL.id, [set('last', 0, 8, 0, 'normal', PULL.id)]);
      await seedActive(PULL.id, [
        set('live', 0, 8, 0, 'normal', PULL.id),
        set('live', 5, 8, 0, 'normal', PULL.id),
      ]);
      render(<App />);

      const card = within(await slot('Last: Mon 30 Nov · 1 set'));
      expect(card.getByText('Top set e1RM')).toBeTruthy();
      // This session's best set carries 5 kg of added load: a real figure. Last time was bare.
      expect(card.getByText('6.3')).toBeTruthy();
      expect(card.getByText(`/ ${DASH} kg`)).toBeTruthy();
      expect(card.queryByText('0.0')).toBeNull();
      expect(card.queryByText(/^[+−]\d/)).toBeNull();
      expect(card.queryByText('0 kg')).toBeNull();
    });

    it('keeps the numbers once a bodyweight entry exists', async () => {
      await db.exercises.put(PULL);
      await db.bodyweights.put({
        id: 'bw1',
        measuredAt: Date.parse('2026-11-20T08:00:00Z'),
        weightCentikg: 8_000,
      });
      await seedActive(PULL.id, [set('live', 0, 8, 0, 'normal', PULL.id)]);
      render(<App />);

      const card = within(await slot('No earlier sets for this exercise.'));
      expect(card.getByText('640 kg')).toBeTruthy();
      expect(card.getByText('101.3')).toBeTruthy();
    });
  });
});

describe('Collapsed exercise card and empty states (LOG-04)', () => {
  const ROW: Exercise = {
    ...BENCH,
    id: 'test:row',
    name: 'Test Row',
    nameKey: 'test row',
    primaryMuscle: 'lats',
  };

  beforeEach(async () => {
    setCounter = 0;
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, ROW]);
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

  /**
   * An active session whose first card (`exerciseId`, with `sets`) is collapsed: a second card
   * holds the most recently logged set, so it opens expanded.
   */
  async function seedCollapsed(exerciseId: string, sets: readonly SetEntry[]) {
    await seedActive(exerciseId, sets);
    await db.sessionExercises.put({
      id: 'live-se1',
      sessionId: 'live',
      exerciseId: ROW.id,
      order: 1,
      slotId: null,
      swappedFromExerciseId: null,
    });
    await db.sets.put({
      ...set('live', 60, 10, 3, 'normal', ROW.id),
      id: 'row-set',
      sessionExerciseId: 'live-se1',
      loggedAt: Date.now(),
    });
  }

  it('summarises uniform last-time sets on one line and counts working sets done', async () => {
    await seedFinished(BENCH.id, [
      set('last', 30, 10, 1),
      set('last', 30, 10, 1),
      set('last', 30, 10, 1),
    ]);
    await seedCollapsed(BENCH.id, []);
    render(<App />);

    expect(await screen.findByText('Last: 3 × 10 @ 30 kg · RIR 1')).toBeTruthy();
    expect(screen.getByLabelText('0 of 3 working sets').textContent).toBe('0/3');
  });

  it('counts the working sets done so far', async () => {
    await seedFinished(BENCH.id, LAST_BENCH());
    await seedCollapsed(BENCH.id, [
      set('live', 80, 8, 2),
      set('live', 80, 8, 2, 'warmup'),
      set('live', 80, 8, 2),
    ]);
    render(<App />);

    expect((await screen.findByLabelText('2 of 4 working sets')).textContent).toBe('2/4');
  });

  it('keeps counting past last time', async () => {
    await seedFinished(BENCH.id, LAST_BENCH());
    await seedCollapsed(
      BENCH.id,
      Array.from({ length: 5 }, () => set('live', 80, 8, 2)),
    );
    render(<App />);

    expect((await screen.findByLabelText('5 of 4 working sets')).textContent).toBe('5/4');
  });

  it('summarises mixed last-time sets with the heaviest one', async () => {
    await seedFinished(BENCH.id, LAST_BENCH());
    await seedCollapsed(BENCH.id, []);
    render(<App />);

    expect(await screen.findByText('Last: 4 sets, top 80 kg × 8 · RIR 2')).toBeTruthy();
  });

  it('says warm-up sets only and keeps the plain count when last time had no working set', async () => {
    await seedFinished(BENCH.id, [set('last', 40, 10, 4, 'warmup')]);
    await seedCollapsed(BENCH.id, []);
    render(<App />);

    expect(await screen.findByText('Last: warm-up sets only')).toBeTruthy();
    expect(screen.getByText('No sets')).toBeTruthy();
  });

  it('writes bodyweight loads as BW+added', async () => {
    const PULL: Exercise = {
      ...BENCH,
      id: 'test:pull',
      name: 'Test Pull-up',
      nameKey: 'test pull-up',
      loadType: 'bodyweight',
    };
    await db.exercises.put(PULL);
    await seedFinished(PULL.id, [
      set('last', 10, 8, 0, 'normal', PULL.id),
      set('last', 10, 8, 0, 'normal', PULL.id),
    ]);
    await seedCollapsed(PULL.id, []);
    render(<App />);

    expect(await screen.findByText('Last: 2 × 8 @ BW+10 · RIR 0')).toBeTruthy();
  });

  it('keeps the plain set count and no summary when the exercise has no last time', async () => {
    await seedCollapsed(BENCH.id, [set('live', 80, 8, 2), set('live', 80, 8, 2)]);
    render(<App />);

    expect(await screen.findByText('2 sets')).toBeTruthy();
    expect(screen.queryByText(/^Last:/)).toBeNull();
    expect(screen.queryByLabelText(/working sets/)).toBeNull();
  });

  it('says there are no earlier sets, with no volume line or bar, for a new exercise', async () => {
    await seedActive(BENCH.id, []);
    render(<App />);

    const card = within(await slot('No earlier sets for this exercise.'));
    expect(card.queryByText(/ kg/)).toBeNull();
    expect(card.queryByTestId('volume-bar-fill')).toBeNull();
    expect(card.queryByText('Top set e1RM')).toBeNull();
  });

  it('shows the current volume alone when the exercise has sets but no last time', async () => {
    await seedActive(BENCH.id, [set('live', 80, 8, 2)]);
    render(<App />);

    const card = within(await slot('No earlier sets for this exercise.'));
    expect(card.getByText('640 kg')).toBeTruthy();
    expect(card.queryByTestId('volume-bar-fill')).toBeNull();
  });

  it('shows the current volume alone, with no bar, when last time had no working volume', async () => {
    await seedFinished(BENCH.id, [set('last', 40, 10, 4, 'warmup')]);
    await seedActive(BENCH.id, [set('live', 80, 8, 2)]);
    render(<App />);

    const card = within(await slot('Last: Mon 30 Nov · 0 sets'));
    expect(card.getByText('640 kg')).toBeTruthy();
    expect(card.queryByText(/to go/)).toBeNull();
    expect(card.queryByTestId('volume-bar-fill')).toBeNull();
  });

  it('shows +n instead of kg to go once last time is passed', async () => {
    await seedFinished(BENCH.id, [set('last', 80, 8, 2)]);
    await seedActive(BENCH.id, [set('live', 80, 8, 2), set('live', 80, 2, 2)]);
    render(<App />);

    const card = within(await slot('Last: Mon 30 Nov · 1 set'));
    expect(card.getByText('+160')).toBeTruthy();
    expect(card.getByLabelText('160 kg more than last time')).toBeTruthy();
  });

  describe('set grid rows (LOG-04)', () => {
    it('shows one pending row per last-time set with row 1 next when nothing is logged', async () => {
      await seedFinished(BENCH.id, LAST_BENCH());
      await seedActive(BENCH.id, []);
      render(<App />);

      expect(await screen.findByText('Set 1, not logged')).toBeTruthy();
      expect(screen.getByText('Set 2, not logged')).toBeTruthy();
      expect(screen.getByText('Set 3, not logged')).toBeTruthy();
      expect(screen.getByText('Set 4, not logged')).toBeTruthy();
      expect(screen.queryByText(sessionCopy.card.empty)).toBeNull();
      expect(screen.getAllByRole('img', { name: 'Next set' })).toHaveLength(1);
      expect(screen.getAllByText('80×8')).toHaveLength(2);
    });

    it('lists logged rows then the remaining last-time sets, aligned by set number', async () => {
      await seedFinished(BENCH.id, LAST_BENCH());
      await seedActive(BENCH.id, [set('live', 80, 8, 2), set('live', 82.5, 8, 1)]);
      render(<App />);

      expect(await screen.findByText('Set 3, not logged')).toBeTruthy();
      expect(screen.getByText('Set 4, not logged')).toBeTruthy();
      expect(screen.queryByText('Set 1, not logged')).toBeNull();
      expect(screen.getAllByRole('img', { name: 'Logged' })).toHaveLength(2);
      expect(screen.getAllByRole('img', { name: 'Next set' })).toHaveLength(1);
    });

    it("keeps 'No sets logged.' with no sets and no last time", async () => {
      await seedActive(BENCH.id, []);
      render(<App />);

      expect(await screen.findByText(sessionCopy.card.empty)).toBeTruthy();
      expect(screen.queryByRole('img', { name: 'Next set' })).toBeNull();
    });
  });

  it('offsets the sticky Log set button with --session-sticky-bottom and the safe area as fallback', async () => {
    await seedActive(BENCH.id, []);
    render(<App />);
    await screen.findByRole('button', { name: 'Log set 1' });

    const css = Array.from(document.querySelectorAll('style'))
      .map((element) => element.textContent ?? '')
      .join('\n');
    expect(css).toMatch(
      /bottom:\s*var\(--session-sticky-bottom,\s*calc\(env\(safe-area-inset-bottom,\s*0px\)\s*\+\s*16px\)\)/,
    );
  });
});

describe('Bodyweight line on the exercise card (EXER-04)', () => {
  const PULL: Exercise = {
    ...BENCH,
    id: 'test:pull',
    name: 'Test Pull-up',
    nameKey: 'test pull-up',
    loadType: 'bodyweight',
  };

  beforeEach(async () => {
    setCounter = 0;
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, PULL]);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
  });

  afterEach(async () => {
    vi.useRealTimers();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the bodyweight in use with its date and an Update button', async () => {
    await db.bodyweights.put({
      id: 'bw1',
      measuredAt: Date.parse('2026-12-03T08:00:00Z'),
      weightCentikg: 8_240,
    });
    await seedActive(PULL.id, []);
    render(<App />);

    expect(await screen.findByText('Bodyweight 82.4 kg \u00b7 3 Dec')).toBeTruthy();
    expect(screen.getByRole('button', { name: bodyweightCopy.updateLabel }).textContent).toBe(
      bodyweightCopy.update,
    );
    expect(screen.queryByRole('button', { name: bodyweightCopy.enterLabel })).toBeNull();
  });

  it('uses the entry in force on the session date, not a later one', async () => {
    await db.bodyweights.bulkPut([
      { id: 'bw1', measuredAt: Date.parse('2026-12-03T08:00:00Z'), weightCentikg: 8_240 },
      { id: 'bw2', measuredAt: Date.parse('2026-12-09T08:00:00Z'), weightCentikg: 9_000 },
    ]);
    await seedActive(PULL.id, []);
    render(<App />);

    expect(await screen.findByText('Bodyweight 82.4 kg \u00b7 3 Dec')).toBeTruthy();
    expect(screen.queryByText(/90 kg/)).toBeNull();
  });

  it('says the bodyweight is not set and offers Enter when there is no entry', async () => {
    await seedActive(PULL.id, []);
    render(<App />);

    expect(await screen.findByText(bodyweightCopy.card.notSet)).toBeTruthy();
    expect(screen.getByRole('button', { name: bodyweightCopy.enterLabel }).textContent).toBe(
      bodyweightCopy.enter,
    );
  });

  it('shows no bodyweight line for an external exercise', async () => {
    await seedActive(BENCH.id, []);
    render(<App />);

    await screen.findByText('No earlier sets for this exercise.');
    expect(screen.queryByText(bodyweightCopy.card.notSet)).toBeNull();
    expect(screen.queryByText(/^Bodyweight /)).toBeNull();
    expect(screen.queryByRole('button', { name: bodyweightCopy.enterLabel })).toBeNull();
    expect(screen.queryByRole('button', { name: bodyweightCopy.updateLabel })).toBeNull();
  });

  it('opens the Bodyweight sheet from Enter and updates the line and volume once saved', async () => {
    await seedActive(PULL.id, [set('live', 10, 8, 0, 'normal', PULL.id)]);
    render(<App />);

    const empty = within(await slot('No earlier sets for this exercise.'));
    expect(empty.getByText('80 kg')).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: bodyweightCopy.enterLabel }));
    const input = (await screen.findByRole('textbox', {
      name: bodyweightCopy.sheet.field,
    })) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.sheet.save }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Bodyweight 80 kg \u00b7 5 Dec')).toBeTruthy();
    expect(
      within(await slot('No earlier sets for this exercise.')).getByText('720 kg'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: bodyweightCopy.updateLabel })).toBeTruthy();
  });

  /** The comparison slot of the expanded card. */
  async function slot(lastLine: string): Promise<HTMLElement> {
    const line = await screen.findByText(lastLine);
    const element = line.parentElement;
    if (element === null) throw new Error('comparison slot missing');
    return element;
  }
});

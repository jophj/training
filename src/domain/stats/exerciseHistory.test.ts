import { describe, expect, it } from 'vitest';
import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { Bodyweight, Session, SetEntry } from '../../db/schema';
import { exerciseBests, exerciseSessions, exerciseTrend } from './exerciseHistory';

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1_000,
    endedAt: 2_000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function entry(
  sessionId: string,
  index: number,
  patch: Partial<SetEntry> = {},
  exerciseId = 'bench',
): SetEntry {
  return {
    id: `${sessionId}-${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}-se`,
    exerciseId,
    index,
    weightCentikg: 8000,
    reps: 5,
    rirHalves: 2,
    kind: 'normal',
    loggedAt: 1_000 + index,
    ...patch,
  };
}

function input(
  sessions: ExerciseHistoryInput['sessions'],
  bodyweights: Bodyweight[] = [],
): Pick<ExerciseHistoryInput, 'sessions' | 'bodyweights'> {
  return { sessions, bodyweights };
}

describe('exerciseSessions', () => {
  it('keeps two sessions on the same local date as two views, newest startedAt first', () => {
    const early = session('early', { startedAt: 1_000 });
    const late = session('late', { startedAt: 5_000 });
    const views = exerciseSessions(
      input([
        { session: early, sets: [entry('early', 0)] },
        { session: late, sets: [entry('late', 0)] },
      ]),
      'external',
    );
    expect(views.map((view) => view.session.id)).toEqual(['late', 'early']);
  });

  it('orders equal startedAt by id descending', () => {
    const views = exerciseSessions(
      input([
        { session: session('a', { startedAt: 7_000 }), sets: [entry('a', 0)] },
        { session: session('c', { startedAt: 7_000 }), sets: [entry('c', 0)] },
        { session: session('b', { startedAt: 7_000 }), sets: [entry('b', 0)] },
      ]),
      'external',
    );
    expect(views.map((view) => view.session.id)).toEqual(['c', 'b', 'a']);
  });

  it('orders by startedAt, not by local date', () => {
    const views = exerciseSessions(
      input([
        { session: session('older', { startedAt: 1_000, localDate: '2026-12-09' }), sets: [] },
        { session: session('newer', { startedAt: 9_000, localDate: '2026-12-01' }), sets: [] },
      ]),
      'external',
    );
    expect(views.map((view) => view.session.id)).toEqual(['newer', 'older']);
  });

  it('sums the working volume of an external lift and ignores warm-ups', () => {
    const [view] = exerciseSessions(
      input([
        {
          session: session('s'),
          sets: [
            entry('s', 0, { weightCentikg: 4000, reps: 10, kind: 'warmup' }),
            entry('s', 1, { weightCentikg: 8250, reps: 6 }),
            entry('s', 2, { weightCentikg: 7000, reps: 8, kind: 'drop' }),
          ],
        },
      ]),
      'external',
    );
    // 82.5 x 6 + 70 x 8 (the drop set counts, the warm-up does not)
    expect(view?.volumeCentikg).toBe(8250 * 6 + 7000 * 8);
  });

  it("uses the bodyweight on or before the session's date for a bodyweight lift", () => {
    const bodyweights: Bodyweight[] = [
      { id: 'b1', measuredAt: Date.UTC(2026, 10, 1, 8), weightCentikg: 8000 },
      { id: 'b2', measuredAt: Date.UTC(2026, 11, 10, 8), weightCentikg: 9000 },
    ];
    const [view] = exerciseSessions(
      input(
        [
          {
            session: session('s', { localDate: '2026-12-01' }),
            sets: [
              entry('s', 0, { weightCentikg: 1000, reps: 10 }, 'pullup'),
              entry('s', 1, { weightCentikg: 0, reps: 5, kind: 'warmup' }, 'pullup'),
            ],
          },
        ],
        bodyweights,
      ),
      'bodyweight',
    );
    // 80 kg on 1 Dec: (80 + 10) x 10 = 900 kg; the warm-up adds nothing.
    expect(view?.bodyweightCentikg).toBe(8000);
    expect(view?.volumeCentikg).toBe(90_000);
  });

  it('is 0 bodyweight and external-only volume when no bodyweight entry exists', () => {
    const [view] = exerciseSessions(
      input([{ session: session('s'), sets: [entry('s', 0, { weightCentikg: 1000, reps: 10 })] }]),
      'bodyweight',
    );
    expect(view?.bodyweightCentikg).toBe(0);
    expect(view?.volumeCentikg).toBe(10_000);
  });

  it('returns nothing for no sessions', () => {
    expect(exerciseSessions(input([]), 'external')).toEqual([]);
  });
});

function views(
  rows: { session: Session; sets: SetEntry[] }[],
  loadType: 'external' | 'bodyweight' = 'external',
  bodyweights: Bodyweight[] = [],
) {
  return exerciseSessions(input(rows, bodyweights), loadType);
}

describe('exerciseTrend', () => {
  it('has no points, latest, first or best when no set is eligible', () => {
    const trend = exerciseTrend(
      views([{ session: session('s'), sets: [entry('s', 0, { reps: 12, rirHalves: 0 })] }]),
      'external',
    );
    expect(trend).toEqual({ points: [], latest: null, first: null, best: null });
  });

  it('runs oldest to newest with the first and latest ends', () => {
    const trend = exerciseTrend(
      views([
        {
          session: session('mid', { localDate: '2026-12-02', startedAt: 2 }),
          sets: [entry('mid', 0)],
        },
        {
          session: session('new', { localDate: '2026-12-03', startedAt: 3 }),
          sets: [entry('new', 0)],
        },
        {
          session: session('old', { localDate: '2026-12-01', startedAt: 1 }),
          sets: [entry('old', 0)],
        },
      ]),
      'external',
    );
    expect(trend.points.map((point) => point.session.id)).toEqual(['old', 'mid', 'new']);
    expect(trend.first?.session.id).toBe('old');
    expect(trend.latest?.session.id).toBe('new');
  });

  it('keeps the earlier session when two sessions share the best e1RM', () => {
    const trend = exerciseTrend(
      views([
        {
          session: session('a', { localDate: '2026-12-01' }),
          sets: [entry('a', 0, { weightCentikg: 9000 })],
        },
        {
          session: session('b', { localDate: '2026-12-02' }),
          sets: [entry('b', 0, { weightCentikg: 8000 })],
        },
        {
          session: session('c', { localDate: '2026-12-03' }),
          sets: [entry('c', 0, { weightCentikg: 9000 })],
        },
      ]),
      'external',
    );
    expect(trend.best?.session.id).toBe('a');
  });
});

describe('exerciseBests', () => {
  it('is empty when there are no sessions', () => {
    expect(exerciseBests([], 'external')).toEqual({ heaviest: null, bestVolume: null });
  });

  it('prefers the heavier set, then more reps, then the earlier set', () => {
    const rows = [
      {
        session: session('s1', { localDate: '2026-12-01', startedAt: 1 }),
        sets: [
          entry('s1', 0, { weightCentikg: 10000, reps: 5 }),
          entry('s1', 1, { weightCentikg: 10000, reps: 6 }),
          entry('s1', 2, { weightCentikg: 10000, reps: 6 }),
          entry('s1', 3, { weightCentikg: 12000, reps: 1, kind: 'warmup' }),
        ],
      },
      {
        session: session('s2', { localDate: '2026-12-02', startedAt: 2 }),
        sets: [entry('s2', 0, { weightCentikg: 10000, reps: 6 })],
      },
    ];
    const { heaviest } = exerciseBests(views(rows), 'external');
    expect(heaviest?.view.session.id).toBe('s1');
    expect(heaviest?.set.index).toBe(1);
    expect(heaviest?.loadCentikg).toBe(10000);
  });

  it('ignores a heavier warm-up and a 0-rep set', () => {
    const { heaviest } = exerciseBests(
      views([
        {
          session: session('s'),
          sets: [
            entry('s', 0, { weightCentikg: 12000, reps: 1, kind: 'warmup' }),
            entry('s', 1, { weightCentikg: 13000, reps: 0 }),
            entry('s', 2, { weightCentikg: 8000, reps: 5 }),
          ],
        },
      ]),
      'external',
    );
    expect(heaviest?.set.index).toBe(2);
  });

  it('ranks a bodyweight lift by bodyweight plus added load, not by the added load', () => {
    const bodyweights: Bodyweight[] = [
      { id: 'b1', measuredAt: Date.UTC(2026, 10, 1, 8), weightCentikg: 8000 },
      { id: 'b2', measuredAt: Date.UTC(2026, 11, 1, 8), weightCentikg: 9000 },
    ];
    const { heaviest } = exerciseBests(
      views(
        [
          {
            session: session('light', { localDate: '2026-11-20', startedAt: 1 }),
            sets: [entry('light', 0, { weightCentikg: 2000, reps: 5 })],
          },
          {
            session: session('heavy', { localDate: '2026-12-02', startedAt: 2 }),
            sets: [entry('heavy', 0, { weightCentikg: 1500, reps: 5 })],
          },
        ],
        'bodyweight',
        bodyweights,
      ),
      'bodyweight',
    );
    // 80 + 20 = 100 kg loses to 90 + 15 = 105 kg.
    expect(heaviest?.view.session.id).toBe('heavy');
    expect(heaviest?.set.weightCentikg).toBe(1500);
    expect(heaviest?.loadCentikg).toBe(10500);
  });

  it('takes the session of the largest working volume and the earlier one on a tie', () => {
    const { bestVolume } = exerciseBests(
      views([
        {
          session: session('a', { localDate: '2026-12-01' }),
          sets: [entry('a', 0, { weightCentikg: 8000, reps: 5 })],
        },
        {
          session: session('b', { localDate: '2026-12-02' }),
          sets: [entry('b', 0, { weightCentikg: 8000, reps: 6 })],
        },
        {
          session: session('c', { localDate: '2026-12-03' }),
          sets: [entry('c', 0, { weightCentikg: 8000, reps: 6 })],
        },
      ]),
      'external',
    );
    expect(bestVolume?.session.id).toBe('b');
  });

  it('is null for volume and heaviest when only warm-ups were logged', () => {
    const bests = exerciseBests(
      views([{ session: session('s'), sets: [entry('s', 0, { kind: 'warmup' })] }]),
      'external',
    );
    expect(bests).toEqual({ heaviest: null, bestVolume: null });
  });
});

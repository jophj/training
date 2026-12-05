import { describe, expect, it } from 'vitest';
import type { Exercise, LoadType, Session, SetEntry } from '../../db/schema';
import { e1rmLifts } from './e1rmLifts';
import { prepareStats, type StatsInput } from './statsBase';
import type { RangeId, YMD } from './weeks';

const TODAY = '2026-12-09';

function exercise(id: string, loadType: LoadType = 'external', archivedAt: number | null = null) {
  return {
    id,
    name: id,
    nameKey: id,
    equipment: null,
    primaryMuscle: 'chest',
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt,
  } satisfies Exercise;
}

function session(id: string, localDate: string, startedAt = 0): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

let counter = 0;

function set(
  sessionId: string,
  exerciseId: string,
  weightKg: number,
  reps: number,
  options: { rirHalves?: number; kind?: SetEntry['kind'] } = {},
): SetEntry {
  counter += 1;
  return {
    id: `${sessionId}-${exerciseId}-${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}:${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg: Math.round(weightKg * 100),
    reps,
    rirHalves: options.rirHalves ?? 2,
    kind: options.kind ?? 'normal',
    loggedAt: counter,
  };
}

function lifts(
  sessions: Session[],
  sets: SetEntry[],
  exercises: Exercise[],
  rangeId: RangeId = '12w',
  deviceToday: YMD = TODAY,
) {
  const dates = sessions.map((entry) => entry.localDate).sort();
  const input: StatsInput = {
    from: '2000-01-01',
    sessions,
    sets,
    exercises,
    bodyweights: [],
    firstFinishedDate: dates[0] ?? null,
    latestFinishedDate: dates[dates.length - 1] ?? null,
    lastFinishedBefore: null,
  };
  return e1rmLifts(prepareStats(input, deviceToday, rangeId));
}

const ALL = [exercise('a'), exercise('b'), exercise('c')];

describe('e1rmLifts', () => {
  it('orders by sessions with an eligible set, then the most recent, then the id', () => {
    const out = lifts(
      [
        session('a1', '2026-11-23'),
        session('a2', '2026-11-30'),
        session('a3', '2026-12-02'),
        session('b1', '2026-11-24'),
        session('b2', '2026-12-01'),
        session('b3', '2026-12-07'),
        session('c1', '2026-12-08'),
      ],
      [
        set('a1', 'a', 100, 5),
        set('a2', 'a', 100, 5),
        set('a3', 'a', 100, 5),
        set('b1', 'b', 100, 5),
        set('b2', 'b', 100, 5),
        set('b3', 'b', 100, 5),
        set('c1', 'c', 100, 5),
      ],
      ALL,
    );
    expect(out.map((lift) => lift.exerciseId)).toEqual(['b', 'a', 'c']);
    expect(out.map((lift) => lift.sessionCount)).toEqual([3, 3, 1]);
  });

  it('falls back to the exercise id when the latest session is the same', () => {
    const out = lifts(
      [session('s', '2026-12-07', 5)],
      [set('s', 'c', 100, 5), set('s', 'a', 100, 5), set('s', 'b', 100, 5)],
      ALL,
    );
    expect(out.map((lift) => lift.exerciseId)).toEqual(['a', 'b', 'c']);
  });

  it('puts the later start time first when the latest date is the same', () => {
    const out = lifts(
      [session('early', '2026-12-07', 1), session('late', '2026-12-07', 2)],
      [set('early', 'a', 100, 5), set('late', 'b', 100, 5)],
      ALL,
    );
    expect(out.map((lift) => lift.exerciseId)).toEqual(['b', 'a']);
  });

  it('ignores sessions outside the range and counts a current-week session', () => {
    const out = lifts(
      [session('old', '2026-10-05'), session('now', '2026-12-08')],
      [set('old', 'a', 100, 5), set('now', 'b', 100, 5)],
      ALL,
      '4w',
    );
    expect(out.map((lift) => lift.exerciseId)).toEqual(['b']);
  });

  it('leaves out a lift with only warm-ups or sets above 10 effective reps', () => {
    const out = lifts(
      [session('s', '2026-12-07')],
      [
        set('s', 'a', 40, 10, { kind: 'warmup', rirHalves: 0 }),
        set('s', 'b', 60, 12, { rirHalves: 0 }),
        set('s', 'c', 60, 10, { rirHalves: 2 }),
      ],
      ALL,
    );
    expect(out).toEqual([]);
  });

  it('keeps the earlier session when two share the best e1RM', () => {
    const out = lifts(
      [session('s1', '2026-11-23'), session('s2', '2026-11-30'), session('s3', '2026-12-07')],
      [set('s1', 'a', 100, 5), set('s2', 'a', 100, 5), set('s3', 'a', 90, 5)],
      ALL,
    );
    expect(out[0]?.best.session.id).toBe('s1');
    expect(out[0]?.latest.session.id).toBe('s3');
    expect(out[0]?.first.session.id).toBe('s1');
  });

  it('picks the highest top set as best, not the latest', () => {
    const out = lifts(
      [session('s1', '2026-11-23'), session('s2', '2026-11-30'), session('s3', '2026-12-07')],
      [set('s1', 'a', 100, 5), set('s2', 'a', 120, 5), set('s3', 'a', 110, 5)],
      ALL,
    );
    expect(out[0]?.best.session.id).toBe('s2');
    expect(out[0]?.best.top.set.weightCentikg).toBe(12000);
  });

  it('has first, latest and best on one point for a single session', () => {
    const out = lifts([session('s', '2026-12-07')], [set('s', 'a', 100, 5)], ALL);
    const lift = out[0];
    expect(lift?.points).toHaveLength(1);
    expect(lift?.first).toBe(lift?.latest);
    expect(lift?.best).toBe(lift?.latest);
    expect(lift?.sessionCount).toBe(1);
  });

  it('still lists a lift whose exercise row is missing, and an archived one', () => {
    const out = lifts(
      [session('s', '2026-12-07')],
      [set('s', 'gone', 100, 5), set('s', 'old', 100, 5)],
      [exercise('old', 'external', 1)],
    );
    const gone = out.find((lift) => lift.exerciseId === 'gone');
    expect(gone?.exercise).toBeUndefined();
    expect(gone?.loadType).toBe('external');
    expect(out.find((lift) => lift.exerciseId === 'old')?.exercise?.archivedAt).toBe(1);
  });
});

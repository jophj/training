import { describe, expect, it } from 'vitest';
import type { Exercise, Session, SetEntry } from '../../db/schema';
import { type AvgRir, avgRir, meanRirTenths } from './avgRir';
import { prepareStats, type StatsInput } from './statsBase';
import { dayNumber, type RangeId, type YMD } from './weeks';

const TODAY = '2026-12-09';

const BENCH: Exercise = {
  id: 'bench',
  name: 'bench',
  nameKey: 'bench',
  equipment: null,
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

function session(
  id: string,
  localDate: string,
  startedAt = 0,
  status: Session['status'] = 'finished',
): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status,
    startedAt,
    endedAt: status === 'finished' ? startedAt + 1 : null,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

let counter = 0;

/** A 100 kg set with the given RIR in halves; `reps` defaults to 5. */
function set(
  sessionId: string,
  rirHalves: number,
  options: { kind?: SetEntry['kind']; reps?: number } = {},
): SetEntry {
  counter += 1;
  return {
    id: `${sessionId}-${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}:ex`,
    exerciseId: 'bench',
    index: counter,
    weightCentikg: 10000,
    reps: options.reps ?? 5,
    rirHalves,
    kind: options.kind ?? 'normal',
    loggedAt: counter,
  };
}

function result(
  sessions: Session[],
  sets: SetEntry[],
  rangeId: RangeId = '12w',
  deviceToday: YMD = TODAY,
): AvgRir {
  const finished = sessions
    .filter((entry) => entry.status === 'finished')
    .map((entry) => entry.localDate)
    .sort();
  const input: StatsInput = {
    from: '2000-01-01',
    sessions,
    sets,
    exercises: [BENCH],
    bodyweights: [],
    firstFinishedDate: finished[0] ?? null,
    latestFinishedDate: finished[finished.length - 1] ?? null,
    lastFinishedBefore: null,
  };
  return avgRir(prepareStats(input, deviceToday, rangeId));
}

describe('avgRir', () => {
  it('reads the mean of a session as exact tenths: 1, 1 and 1.5 RIR is 1.2', () => {
    const out = result([session('a', '2026-12-07')], [set('a', 2), set('a', 2), set('a', 3)]);
    expect(out.points).toHaveLength(1);
    expect(out.points[0]?.tenths).toBe(12);
    expect(out.headlineTenths).toBe(12);
  });

  it('rounds a half tenth up in the session mean', () => {
    const out = result([session('a', '2026-12-07')], [set('a', 1), set('a', 2)]);
    expect(out.points[0]?.tenths).toBe(8);
  });

  it('counts normal and drop sets and leaves warm-ups and 0-rep sets out', () => {
    const out = result(
      [session('a', '2026-12-07')],
      [
        set('a', 0, { kind: 'warmup' }),
        set('a', 4),
        set('a', 2, { kind: 'drop' }),
        set('a', 0, { reps: 0 }),
      ],
    );
    // (4 + 2) halves over 2 sets = 3 halves = 1.5 RIR
    expect(out.points[0]?.tenths).toBe(15);
  });

  it('gives a session with only warm-ups or 0-rep sets no point', () => {
    const out = result(
      [session('w', '2026-12-07'), session('z', '2026-12-08')],
      [set('w', 0, { kind: 'warmup' }), set('z', 2, { reps: 0 })],
    );
    expect(out.points).toEqual([]);
    expect(out.headlineTenths).toBeNull();
  });

  it('ignores an active session', () => {
    const out = result(
      [session('act', '2026-12-08', 0, 'active'), session('a', '2026-12-07')],
      [set('act', 0), set('a', 4)],
    );
    expect(out.points).toHaveLength(1);
    expect(out.headlineTenths).toBe(20);
  });

  describe('headline', () => {
    it('is the mean of the session means, not the mean of the sets', () => {
      // 1.0 RIR over 2 sets and 2.0 RIR over 6 sets: mean of means 1.5, mean of sets 1.75.
      const out = result(
        [session('a', '2026-12-01'), session('b', '2026-12-07')],
        [
          set('a', 2),
          set('a', 2),
          set('b', 4),
          set('b', 4),
          set('b', 4),
          set('b', 4),
          set('b', 4),
          set('b', 4),
        ],
      );
      expect(out.headlineTenths).toBe(15);
    });

    it('rounds the exact mean of means once, half up', () => {
      // Session means 0.5 and 1.0: 0.75, so 7.5 tenths rounds to 8.
      const out = result(
        [session('a', '2026-12-01'), session('b', '2026-12-07')],
        [set('a', 1), set('b', 2)],
      );
      expect(out.points.map((point) => point.tenths)).toEqual([5, 10]);
      expect(out.headlineTenths).toBe(8);
    });

    it('does not accumulate float error in the mean of three uneven sessions', () => {
      // One half-RIR over 3 sets, over 1 set and over 6 sets: the means are 1/3, 1 and 1/6 halves,
      // 3/2 together, so 1/2 half over 3 sessions = 0.25 RIR = exactly 2.5 tenths, which is 3.
      const out = result(
        [session('a', '2026-11-30'), session('b', '2026-12-01'), session('c', '2026-12-07')],
        [
          set('a', 0),
          set('a', 0),
          set('a', 1),
          set('b', 1),
          set('c', 0),
          set('c', 0),
          set('c', 0),
          set('c', 0),
          set('c', 0),
          set('c', 1),
        ],
      );
      expect(out.headlineTenths).toBe(3);
    });
  });

  describe('previous window', () => {
    const OLD = session('old', '2026-11-02');
    const NOW = session('now', '2026-12-01');

    it('averages only the sessions of the window before the range', () => {
      const out = result(
        [session('older', '2026-10-05'), OLD, NOW],
        [set('older', 0), set('old', 6), set('now', 2)],
        '4w',
      );
      expect(out.points).toHaveLength(1);
      expect(out.headlineTenths).toBe(10);
      expect(out.previousTenths).toBe(30);
    });

    it('is null when no window before the range remains', () => {
      const out = result([session('a', '2026-11-24'), NOW], [set('a', 2), set('now', 2)], '4w');
      expect(out.previousTenths).toBeNull();
    });

    it('is null when the window before the range has only warm-up sessions', () => {
      const out = result([OLD, NOW], [set('old', 0, { kind: 'warmup' }), set('now', 2)], '4w');
      expect(out.previousTenths).toBeNull();
      expect(out.headlineTenths).toBe(10);
    });
  });

  describe('points', () => {
    it('are ordered by date, start time and id; same-day sessions share the day', () => {
      const out = result(
        [
          session('late', '2026-12-07', 2),
          session('b', '2026-12-07', 1),
          session('a', '2026-12-07', 1),
          session('early', '2026-12-01', 9),
        ],
        [set('late', 2), set('b', 2), set('a', 2), set('early', 2)],
      );
      expect(out.points.map((point) => point.session.id)).toEqual(['early', 'a', 'b', 'late']);
      const day = dayNumber('2026-12-07');
      expect(out.points.slice(1).map((point) => point.day)).toEqual([day, day, day]);
    });

    it('place a session dated after today at the display today instead of dropping it', () => {
      // Device 2026-12-09, session 2026-12-20: the display today is 2026-12-11.
      const out = result([session('future', '2026-12-20')], [set('future', 2)]);
      expect(out.points).toHaveLength(1);
      expect(out.points[0]?.day).toBe(dayNumber('2026-12-11'));
    });

    it('leave out sessions outside the range', () => {
      const out = result(
        [session('old', '2026-09-01'), session('now', '2026-12-07')],
        [set('old', 2), set('now', 2)],
        '4w',
      );
      expect(out.points.map((point) => point.session.id)).toEqual(['now']);
    });
  });
});

describe('meanRirTenths', () => {
  it('reads RIR 1, 1 and 1.5 as 1.2', () => {
    expect(meanRirTenths([set('a', 2), set('a', 2), set('a', 3)])).toBe(12);
  });

  it('rounds a half tenth up', () => {
    expect(meanRirTenths([set('a', 1), set('a', 2)])).toBe(8);
  });

  it('counts normal and drop sets and ignores warm-ups and 0-rep sets', () => {
    expect(
      meanRirTenths([
        set('a', 0, { kind: 'warmup' }),
        set('a', 4),
        set('a', 2, { kind: 'drop' }),
        set('a', 0, { reps: 0 }),
      ]),
    ).toBe(15);
  });

  it('is null with only warm-ups or 0-rep sets, and with no sets', () => {
    expect(meanRirTenths([set('a', 0, { kind: 'warmup' }), set('a', 2, { reps: 0 })])).toBeNull();
    expect(meanRirTenths([])).toBeNull();
  });

  it('agrees with the session point the Stats card plots', () => {
    const sets = [set('a', 3), set('a', 2), set('a', 5)];
    const out = result([session('a', '2026-12-07')], sets);
    expect(meanRirTenths(sets)).toBe(out.points[0]?.tenths);
  });
});

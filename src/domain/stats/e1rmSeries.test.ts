import { describe, expect, it } from 'vitest';
import type { LoadType, Session, SetEntry } from '../../db/schema';
import { topE1rmTenths } from './e1rm';
import { e1rmSeries, sessionTopSet } from './e1rmSeries';
import { exerciseFigures } from './exerciseComparison';
import { effectiveLoadCentikg } from './volume';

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

function set(index: number, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: `set-${index}`,
    sessionId: 's',
    sessionExerciseId: 'se',
    exerciseId: 'lift',
    index,
    weightCentikg: 10000,
    reps: 5,
    rirHalves: 0,
    kind: 'normal',
    loggedAt: 1_000 + index,
    ...patch,
  };
}

const external = (entry: SetEntry) => entry.weightCentikg;

describe('sessionTopSet', () => {
  it('returns the 1-rep RIR 0 load itself as tenths', () => {
    const top = sessionTopSet([set(0, { weightCentikg: 10000, reps: 1, rirHalves: 0 })], external);
    expect(top?.tenths).toBe(1000);
    expect(top?.loadCentikg).toBe(10000);
  });

  it('accepts 10 effective reps and drops 10.5', () => {
    expect(sessionTopSet([set(0, { reps: 10, rirHalves: 0 })], external)).not.toBeNull();
    expect(sessionTopSet([set(0, { reps: 10, rirHalves: 1 })], external)).toBeNull();
  });

  it('never picks a warm-up or a 0-rep set', () => {
    const sets = [set(0, { kind: 'warmup', weightCentikg: 20000 }), set(1, { reps: 0 })];
    expect(sessionTopSet(sets, external)).toBeNull();
  });

  it('keeps the lower index when two sets have the same e1RM', () => {
    const sets = [set(0, { reps: 5, rirHalves: 2 }), set(1, { reps: 5, rirHalves: 2 })];
    expect(sessionTopSet(sets, external)?.set.index).toBe(0);
  });

  it('keeps the earlier set when a later one has the same effective reps', () => {
    // 5 reps at 100 kg RIR 1 and 6 reps at 100 kg RIR 0 are both 6 effective reps: 120.0.
    const sets = [set(0, { reps: 5, rirHalves: 2 }), set(1, { reps: 6, rirHalves: 0 })];
    const top = sessionTopSet(sets, external);
    expect(top?.tenths).toBe(1200);
    expect(top?.set.index).toBe(0);
  });

  it('matches topE1rmTenths for mixed sets', () => {
    const sets = [
      set(0, { kind: 'warmup', weightCentikg: 4000, reps: 8 }),
      set(1, { weightCentikg: 9000, reps: 8, rirHalves: 3 }),
      set(2, { kind: 'drop', weightCentikg: 7000, reps: 12, rirHalves: 0 }),
      set(3, { weightCentikg: 10050, reps: 1, rirHalves: 0 }),
      set(4, { weightCentikg: 9500, reps: 6, rirHalves: 1 }),
    ];
    expect(sessionTopSet(sets, external)?.tenths).toBe(topE1rmTenths(sets, external));
  });
});

describe('e1rmSeries', () => {
  type Row = { session: Session; sets: SetEntry[]; bodyweightCentikg: number };

  const mixed: Row[] = [
    {
      session: session('a', { localDate: '2026-11-02', startedAt: 10 }),
      sets: [
        set(0, { kind: 'warmup', weightCentikg: 4000, reps: 5 }),
        set(1, { weightCentikg: 8000, reps: 8, rirHalves: 2 }),
      ],
      bodyweightCentikg: 8000,
    },
    {
      session: session('b', { localDate: '2026-11-09', startedAt: 20 }),
      sets: [
        set(0, { weightCentikg: 8250, reps: 6, rirHalves: 1 }),
        set(1, { kind: 'drop', weightCentikg: 6000, reps: 12, rirHalves: 0 }),
      ],
      bodyweightCentikg: 8000,
    },
    {
      session: session('c', { localDate: '2026-11-16', startedAt: 30 }),
      sets: [set(0, { weightCentikg: 10000, reps: 1, rirHalves: 0 })],
      bodyweightCentikg: 8100,
    },
    {
      session: session('d', { localDate: '2026-11-23', startedAt: 40 }),
      sets: [set(0, { weightCentikg: 1000, reps: 8, rirHalves: 2 })],
      bodyweightCentikg: 8200,
    },
    {
      session: session('e', { localDate: '2026-11-30', startedAt: 50 }),
      sets: [set(0, { weightCentikg: 0, reps: 10, rirHalves: 0 })],
      bodyweightCentikg: 8200,
    },
    {
      session: session('f', { localDate: '2026-12-03', startedAt: 60 }),
      sets: [
        set(0, { weightCentikg: 8500, reps: 5, rirHalves: 2 }),
        set(1, { weightCentikg: 8500, reps: 5, rirHalves: 2 }),
      ],
      bodyweightCentikg: 0,
    },
  ];

  it.each<LoadType>(['external', 'bodyweight'])(
    'equals the live card top-set e1RM of every session (%s)',
    (loadType) => {
      const points = e1rmSeries(mixed, loadType);
      expect(points.length).toBe(mixed.length);
      for (const point of points) {
        const row = mixed.find((candidate) => candidate.session.id === point.session.id);
        expect(row).toBeDefined();
        if (row === undefined) continue;
        const live = exerciseFigures(row.sets, loadType, row.bodyweightCentikg).topE1rmTenths;
        expect(point.top.tenths).toBe(live);
        expect(point.top.tenths).toBe(
          topE1rmTenths(row.sets, (entry) =>
            effectiveLoadCentikg(loadType, entry.weightCentikg, row.bodyweightCentikg),
          ),
        );
      }
    },
  );

  it('adds the session bodyweight to the added load of a bodyweight lift', () => {
    const [point] = e1rmSeries(
      [
        {
          session: session('x'),
          sets: [set(0, { weightCentikg: 1000, reps: 1 })],
          bodyweightCentikg: 8000,
        },
      ],
      'bodyweight',
    );
    // (80 + 10) kg, 1 rep at RIR 0: the load itself.
    expect(point?.top.tenths).toBe(900);
    expect(point?.top.loadCentikg).toBe(9000);
  });

  it('orders by local date, then startedAt, then id, regardless of input order', () => {
    const sets = [set(0)];
    const points = e1rmSeries(
      [
        {
          session: session('late', { localDate: '2026-12-03', startedAt: 18 * 3600_000 }),
          sets,
          bodyweightCentikg: 0,
        },
        {
          session: session('early', { localDate: '2026-12-03', startedAt: 9 * 3600_000 }),
          sets,
          bodyweightCentikg: 0,
        },
        {
          session: session('older', { localDate: '2026-12-01', startedAt: 99 * 3600_000 }),
          sets,
          bodyweightCentikg: 0,
        },
        {
          session: session('b', { localDate: '2026-12-05', startedAt: 5 }),
          sets,
          bodyweightCentikg: 0,
        },
        {
          session: session('a', { localDate: '2026-12-05', startedAt: 5 }),
          sets,
          bodyweightCentikg: 0,
        },
      ],
      'external',
    );
    expect(points.map((point) => point.session.id)).toEqual(['older', 'early', 'late', 'a', 'b']);
  });

  it('skips a session with only warm-ups and one with a date that is not a calendar date', () => {
    const points = e1rmSeries(
      [
        { session: session('warm'), sets: [set(0, { kind: 'warmup' })], bodyweightCentikg: 0 },
        {
          session: session('bad', { localDate: 'not-a-date' }),
          sets: [set(0)],
          bodyweightCentikg: 0,
        },
        {
          session: session('ok', { localDate: '2026-12-02' }),
          sets: [set(0)],
          bodyweightCentikg: 0,
        },
      ],
      'external',
    );
    expect(points.map((point) => point.session.id)).toEqual(['ok']);
  });

  it('returns nothing for no sessions', () => {
    expect(e1rmSeries([], 'external')).toEqual([]);
  });
});

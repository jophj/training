import { describe, expect, it } from 'vitest';
import type { Bodyweight, Exercise, LoadType, Session, SetEntry } from '../../db/schema';
import { divRound, formatSignedPercent, pctChange, ratioTenths } from './rounding';
import { isCountableSet, prepareStats, type StatsInput } from './statsBase';
import { type WeeklyVolume, weeklyVolume } from './weeklyVolume';
import type { RangeId, YMD } from './weeks';

const MINUS = '−';
const TODAY = '2026-12-09';

function exercise(id: string, loadType: LoadType = 'external'): Exercise {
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
    archivedAt: null,
  };
}

function session(
  id: string,
  localDate: string,
  status: Session['status'] = 'finished',
  startedAt = 0,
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

function set(
  sessionId: string,
  index: number,
  weightKg: number,
  reps: number,
  options: { kind?: SetEntry['kind']; exerciseId?: string } = {},
): SetEntry {
  return {
    id: `${sessionId}-${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}:ex`,
    exerciseId: options.exerciseId ?? 'bench',
    index,
    weightCentikg: Math.round(weightKg * 100),
    reps,
    rirHalves: 2,
    kind: options.kind ?? 'normal',
    loggedAt: index,
  };
}

type Fixture = {
  sessions: Session[];
  sets: SetEntry[];
  bodyweights?: Bodyweight[];
  exercises?: Exercise[];
};

/** A StatsInput as the loader would answer it for these rows. */
function input(fixture: Fixture, from: YMD = '2000-01-01'): StatsInput {
  const finished = fixture.sessions
    .filter((entry) => entry.status === 'finished' && /^\d{4}-\d{2}-\d{2}$/.test(entry.localDate))
    .map((entry) => entry.localDate)
    .sort();
  return {
    from,
    sessions: fixture.sessions,
    sets: fixture.sets,
    exercises: fixture.exercises ?? [exercise('bench')],
    bodyweights: fixture.bodyweights ?? [],
    firstFinishedDate: finished[0] ?? null,
    latestFinishedDate: finished[finished.length - 1] ?? null,
    lastFinishedBefore: null,
  };
}

function figures(fixture: Fixture, rangeId: RangeId = '12w', today: YMD = TODAY): WeeklyVolume {
  return weeklyVolume(prepareStats(input(fixture), today, rangeId));
}

// 1000 kg, 2000 kg and 1600 kg (+ a warm-up that never counts) in three consecutive weeks.
const BASE: Fixture = {
  sessions: [session('a', '2026-11-23'), session('b', '2026-11-30'), session('c', '2026-12-07')],
  sets: [
    set('a', 0, 100, 10),
    set('b', 0, 100, 10),
    set('b', 1, 100, 10),
    set('c', 0, 100, 8),
    set('c', 1, 100, 8),
    set('c', 2, 40, 10, { kind: 'warmup' }),
  ],
};

describe('weeklyVolume', () => {
  it('sums each week, averages the complete weeks and compares this week with the mean', () => {
    const result = figures(BASE);
    expect(result.weeks).toEqual([
      { week: '2026-11-23', kg: 1000 },
      { week: '2026-11-30', kg: 2000 },
      { week: '2026-12-07', kg: 1600 },
    ]);
    expect(result.currentKg).toBe(1600);
    expect(result.averageKg).toBe(1500);
    expect(result.completeWeekCount).toBe(2);
    expect(result.changePct).toBe(7);
    expect(result.hasSessions).toBe(true);
  });

  it('counts a week without sessions inside the range as 0 in the mean', () => {
    const result = figures({
      sessions: [session('a', '2026-11-16'), session('b', '2026-11-30')],
      sets: [set('a', 0, 100, 10), set('b', 0, 100, 10), set('b', 1, 100, 10)],
    });
    expect(result.weeks.map((entry) => entry.week)).toEqual([
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
    ]);
    expect(result.weeks[1]?.kg).toBe(0);
    expect(result.currentKg).toBe(0);
    expect(result.averageKg).toBe(1000);
    expect(result.changePct).toBe(-100);
  });

  it('reads no change when the first finished session is this week (no complete week)', () => {
    const result = figures({
      sessions: [session('c', '2026-12-07')],
      sets: [set('c', 0, 100, 8)],
    });
    expect(result.completeWeekCount).toBe(0);
    expect(result.averageKg).toBeNull();
    expect(result.changePct).toBeNull();
    expect(result.currentKg).toBe(800);
  });

  it('reads a mean of 0 as no change when the complete weeks hold only warm-ups', () => {
    const result = figures({
      sessions: [session('a', '2026-11-30'), session('c', '2026-12-07')],
      sets: [set('a', 0, 40, 10, { kind: 'warmup' }), set('c', 0, 100, 8)],
    });
    expect(result.averageKg).toBe(0);
    expect(result.changePct).toBeNull();
  });

  it('clips the range to the first session without dropping weeks', () => {
    const long: Fixture = {
      sessions: [session('old', '2026-05-11'), session('c', '2026-12-07')],
      sets: [set('old', 0, 100, 10), set('c', 0, 100, 8)],
    };
    expect(figures(long, '4w').weeks).toHaveLength(4);
    expect(figures(long, '12w').weeks).toHaveLength(12);
    const recent = figures({ sessions: [session('b', '2026-11-30')], sets: [set('b', 0, 50, 10)] });
    expect(recent.weeks.map((entry) => entry.week)).toEqual(['2026-11-30', '2026-12-07']);
  });

  it('adds the bodyweight in force on the session date to a bodyweight lift', () => {
    const fixture: Fixture = {
      sessions: [session('a', '2026-12-07')],
      sets: [set('a', 0, 10, 10, { exerciseId: 'pullup' })],
      exercises: [exercise('pullup', 'bodyweight')],
      bodyweights: [
        { id: 'w', measuredAt: new Date(2026, 11, 1, 8, 0).getTime(), weightCentikg: 8000 },
      ],
    };
    expect(figures(fixture).currentKg).toBe(900);
  });

  it('counts a bodyweight lift with 0 bodyweight when no entry exists yet, as Phase 3 does', () => {
    const fixture: Fixture = {
      sessions: [session('a', '2026-12-07')],
      sets: [set('a', 0, 10, 10, { exerciseId: 'pullup' })],
      exercises: [exercise('pullup', 'bodyweight')],
    };
    expect(figures(fixture).currentKg).toBe(100);
  });

  it('leaves out the active session and a session with an invalid localDate', () => {
    const noisy: Fixture = {
      sessions: [
        ...BASE.sessions,
        session('active', '2026-12-08', 'active'),
        session('bad', '2026-13-01'),
        session('feb', '2026-02-30'),
      ],
      sets: [
        ...BASE.sets,
        set('active', 0, 200, 10),
        set('bad', 0, 200, 10),
        set('feb', 0, 200, 10),
      ],
    };
    expect(figures(noisy)).toEqual(figures(BASE));
  });

  it('counts a session dated in a later week toward the current week, never adding a week', () => {
    const fixture: Fixture = {
      sessions: [...BASE.sessions, session('future', '2026-12-20')],
      sets: [...BASE.sets, set('future', 0, 100, 5)],
    };
    const base = prepareStats(input(fixture), TODAY, '12w');
    expect(base.today).toBe('2026-12-11');
    expect(base.range.currentWeek).toBe('2026-12-07');
    const future = base.sessions.find((facts) => facts.session.id === 'future');
    expect(future?.date).toBe('2026-12-11');
    expect(future?.week).toBe('2026-12-07');
    const result = weeklyVolume(base);
    expect(result.currentKg).toBe(2100);
    expect(result.weeks[result.weeks.length - 1]?.week).toBe('2026-12-07');
    expect(result.averageKg).toBe(1500);
    expect(result.completeWeekCount).toBe(2);
  });

  it('keeps a session dated later inside the current week in its own week', () => {
    const fixture: Fixture = {
      sessions: [...BASE.sessions, session('soon', '2026-12-11')],
      sets: [...BASE.sets, set('soon', 0, 100, 3)],
    };
    const base = prepareStats(input(fixture), TODAY, '12w');
    const soon = base.sessions.find((facts) => facts.session.id === 'soon');
    expect(soon?.week).toBe('2026-12-07');
    expect(weeklyVolume(base).currentKg).toBe(1900);
  });

  it('caps the display today at the Sunday of the device week for a far future-dated session', () => {
    const fixture: Fixture = {
      sessions: [session('mon', '2026-12-14')],
      sets: [set('mon', 0, 100, 5)],
    };
    const base = prepareStats(input(fixture), '2026-12-12', '12w');
    expect(base.today).toBe('2026-12-13');
    expect(base.range.currentWeek).toBe('2026-12-07');
    expect(base.range.weeks).toEqual(['2026-12-07']);
    const result = weeklyVolume(base);
    expect(result.hasSessions).toBe(true);
    expect(result.currentKg).toBe(500);
  });

  it('gives the same figures whatever the order of the sessions and sets', () => {
    const shuffled: Fixture = {
      sessions: [...BASE.sessions].reverse(),
      sets: [...BASE.sets].reverse(),
    };
    expect(figures(shuffled)).toEqual(figures(BASE));
  });

  it('keeps Sunday and Monday sessions in adjacent weeks', () => {
    const result = figures({
      sessions: [session('sun', '2026-12-06'), session('mon', '2026-12-07')],
      sets: [set('sun', 0, 100, 10), set('mon', 0, 100, 5)],
    });
    expect(result.weeks).toEqual([
      { week: '2026-11-30', kg: 1000 },
      { week: '2026-12-07', kg: 500 },
    ]);
  });

  it('reports no sessions when none falls inside the range weeks', () => {
    const result = figures({
      sessions: [session('old', '2026-05-11')],
      sets: [set('old', 0, 100, 10)],
    });
    expect(result.hasSessions).toBe(false);
    expect(result.weeks).toHaveLength(12);
    expect(result.currentKg).toBe(0);
  });

  it('treats a 0-rep working set as inert for countable sets', () => {
    expect(isCountableSet({ kind: 'normal', reps: 0 })).toBe(false);
    expect(isCountableSet({ kind: 'drop', reps: 1 })).toBe(true);
    expect(isCountableSet({ kind: 'warmup', reps: 8 })).toBe(false);
  });
});

describe('rounding', () => {
  it.each([
    [1600, 1500, 7],
    [1450, 1500, -3],
    [1500, 1500, 0],
    [0, 1000, -100],
  ])('pctChange(%i, %i) = %i', (current, baseline, expected) => {
    expect(pctChange(current, baseline)).toBe(expected);
  });

  it('never returns -0', () => {
    expect(Object.is(pctChange(1500, 1500), 0)).toBe(true);
    expect(Object.is(pctChange(1000, 1001), 0)).toBe(true);
  });

  it('has no percent without a baseline or with a baseline of 0', () => {
    expect(pctChange(5, 0)).toBeNull();
    expect(pctChange(5, null)).toBeNull();
  });

  it('formats signed percents with U+2212 and a dash for none', () => {
    expect(formatSignedPercent(7)).toBe('+7%');
    expect(formatSignedPercent(-3)).toBe(`${MINUS}3%`);
    expect(formatSignedPercent(0)).toBe('0%');
    expect(formatSignedPercent(null)).toBe('—');
  });

  it('rounds integer ratios half up', () => {
    expect(ratioTenths(7, 2)).toBe(35);
    expect(divRound(5, 2)).toBe(3);
    expect(divRound(4, 3)).toBe(1);
  });
});

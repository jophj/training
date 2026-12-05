import { describe, expect, it } from 'vitest';
import type { Bodyweight, Exercise, LoadType, Session, SetEntry } from '../../db/schema';
import { isHardSet, muscleFigures } from './hardSets';
import { GROUP_ORDER, type MuscleGroup } from './muscleGroups';
import { prepareStats, type StatsInput } from './statsBase';
import type { RangeId, YMD } from './weeks';

const TODAY = '2026-12-09';

function exercise(
  id: string,
  primaryMuscle: string,
  options: { loadType?: LoadType; archivedAt?: number | null } = {},
): Exercise {
  return {
    id,
    name: id,
    nameKey: id,
    equipment: null,
    primaryMuscle,
    loadType: options.loadType ?? 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: options.archivedAt ?? null,
  };
}

function session(id: string, localDate: YMD): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 0,
    endedAt: 1,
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
  options: {
    kg?: number;
    reps?: number;
    rirHalves?: number;
    kind?: SetEntry['kind'];
  } = {},
): SetEntry {
  counter += 1;
  return {
    id: `set-${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}:${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg: Math.round((options.kg ?? 100) * 100),
    reps: options.reps ?? 5,
    rirHalves: options.rirHalves ?? 2,
    kind: options.kind ?? 'normal',
    loggedAt: counter,
  };
}

type Fixture = {
  sessions: Session[];
  sets: SetEntry[];
  exercises: Exercise[];
  bodyweights?: Bodyweight[];
};

function figures(fixture: Fixture, max = 6, range: RangeId = '12w') {
  const dates = fixture.sessions.map((entry) => entry.localDate).sort();
  const input: StatsInput = {
    from: '2000-01-01',
    sessions: fixture.sessions,
    sets: fixture.sets,
    exercises: fixture.exercises,
    bodyweights: fixture.bodyweights ?? [],
    firstFinishedDate: dates[0] ?? null,
    latestFinishedDate: dates[dates.length - 1] ?? null,
    lastFinishedBefore: null,
  };
  return muscleFigures(prepareStats(input, TODAY, range), max);
}

/** The row of one group (the fixed list always holds the ten named groups). */
function rowOf(result: ReturnType<typeof figures>, group: MuscleGroup) {
  const row = result.rows.find((entry) => entry.group === group);
  if (row === undefined) throw new Error(`no row for ${group}`);
  return row;
}

describe('isHardSet', () => {
  const working = (rirHalves: number, extra: Partial<SetEntry> = {}) => ({
    kind: 'normal' as const,
    reps: 5,
    rirHalves,
    ...extra,
  });

  it('counts a set at the threshold and one below, and not one half step above', () => {
    expect(isHardSet(working(6), 6)).toBe(true);
    expect(isHardSet(working(7), 6)).toBe(false);
    expect(isHardSet(working(0), 6)).toBe(true);
  });

  it('never counts a warm-up or a set with no reps', () => {
    expect(isHardSet(working(0, { kind: 'warmup' }), 6)).toBe(false);
    expect(isHardSet(working(0, { reps: 0 }), 6)).toBe(false);
  });

  it('counts a drop set like a normal set', () => {
    expect(isHardSet(working(4, { kind: 'drop' }), 6)).toBe(true);
  });

  it('with a threshold of 0 only RIR 0 counts and with 10 every working set counts', () => {
    expect(isHardSet(working(0), 0)).toBe(true);
    expect(isHardSet(working(1), 0)).toBe(false);
    expect(isHardSet(working(10), 10)).toBe(true);
    expect(isHardSet(working(10, { kind: 'warmup' }), 10)).toBe(false);
  });
});

describe('muscleFigures groups', () => {
  const base = { sessions: [session('s1', '2026-11-23'), session('s2', '2026-11-30')] };

  it('puts a chest lift and a lats lift in the Chest and Back rows', () => {
    const result = figures({
      ...base,
      exercises: [exercise('bench', 'chest'), exercise('row', 'lats')],
      sets: [set('s1', 'bench'), set('s2', 'bench'), set('s1', 'row'), set('s2', 'row')],
    });
    expect(rowOf(result, 'chest').hardTenths).toBe(10);
    expect(rowOf(result, 'back').hardTenths).toBe(10);
    expect(rowOf(result, 'shoulders').hardTenths).toBe(0);
  });

  it('counts forearms toward Biceps', () => {
    const result = figures({
      ...base,
      exercises: [exercise('wrist', 'forearms')],
      sets: [set('s1', 'wrist'), set('s2', 'wrist')],
    });
    expect(rowOf(result, 'biceps').hardTenths).toBe(10);
  });

  it('counts a missing exercise row and a wrong-case muscle toward Other and shows the row', () => {
    const result = figures({
      ...base,
      exercises: [exercise('shouty', 'Chest')],
      sets: [set('s1', 'shouty'), set('s2', 'gone')],
    });
    expect(result.rows.map((row) => row.group)).toEqual([...GROUP_ORDER, 'other']);
    expect(rowOf(result, 'other').hardTenths).toBe(10);
    expect(rowOf(result, 'chest').hardTenths).toBe(0);
  });

  it('has no Other row when every set maps to a group', () => {
    const result = figures({
      ...base,
      exercises: [exercise('bench', 'chest')],
      sets: [set('s1', 'bench')],
    });
    expect(result.rows.map((row) => row.group)).toEqual([...GROUP_ORDER]);
  });

  it('counts an archived exercise toward its group', () => {
    const result = figures({
      ...base,
      exercises: [exercise('bench', 'chest', { archivedAt: 5 })],
      sets: [set('s1', 'bench'), set('s2', 'bench')],
    });
    expect(rowOf(result, 'chest').hardTenths).toBe(10);
  });

  it('keeps the fixed order whatever the values', () => {
    const result = figures({
      ...base,
      exercises: [exercise('calf', 'calves'), exercise('bench', 'chest')],
      sets: [set('s1', 'calf'), set('s1', 'calf'), set('s2', 'calf'), set('s1', 'bench')],
    });
    expect(result.rows.map((row) => row.group)).toEqual([...GROUP_ORDER]);
  });
});

describe('muscleFigures averages', () => {
  const exercises = [exercise('bench', 'chest')];

  it('averages 3 and 1 hard chest sets over two complete weeks to 2.0 a week', () => {
    const result = figures({
      sessions: [session('s1', '2026-11-23'), session('s2', '2026-11-30')],
      exercises,
      sets: [
        set('s1', 'bench'),
        set('s1', 'bench'),
        set('s1', 'bench'),
        set('s2', 'bench'),
        // Above the threshold and a warm-up: neither counts.
        set('s2', 'bench', { rirHalves: 7 }),
        set('s2', 'bench', { rirHalves: 0, kind: 'warmup' }),
      ],
    });
    expect(rowOf(result, 'chest').hardTenths).toBe(20);
    expect(result.completeWeekCount).toBe(2);
  });

  it('rounds one hard set over three complete weeks to 0.3, half up on the tenth', () => {
    const result = figures({
      sessions: [
        session('s0', '2026-11-16'),
        session('s1', '2026-11-23'),
        session('s2', '2026-11-30'),
      ],
      exercises,
      sets: [set('s0', 'bench')],
    });
    expect(rowOf(result, 'chest').hardTenths).toBe(3);
  });

  it('never lets the current week enter the average', () => {
    const result = figures({
      sessions: [session('s1', '2026-11-30'), session('now', '2026-12-08')],
      exercises,
      sets: [set('s1', 'bench'), set('now', 'bench'), set('now', 'bench')],
    });
    expect(rowOf(result, 'chest').hardTenths).toBe(10);
  });

  it('averages the weekly volume of each group over the complete weeks', () => {
    const result = figures({
      sessions: [session('s1', '2026-11-23'), session('s2', '2026-11-30')],
      exercises,
      // 100 kg x 10 = 1,000 kg and 100 kg x 20 = 2,000 kg.
      sets: [set('s1', 'bench', { reps: 10 }), set('s2', 'bench', { reps: 20 })],
    });
    expect(rowOf(result, 'chest').volumeKg).toBe(1500);
  });

  it('adds the bodyweight in force on each session to a bodyweight exercise', () => {
    const result = figures({
      sessions: [session('s1', '2026-11-23'), session('s2', '2026-11-30')],
      exercises: [exercise('dip', 'triceps', { loadType: 'bodyweight' })],
      bodyweights: [
        { id: 'a', measuredAt: new Date(2026, 10, 1, 8).getTime(), weightCentikg: 8000 },
        { id: 'b', measuredAt: new Date(2026, 10, 28, 8).getTime(), weightCentikg: 8200 },
      ],
      // 10 reps with no added load: 80 kg x 10 in week one, 82 kg x 10 in week two.
      sets: [set('s1', 'dip', { kg: 0, reps: 10 }), set('s2', 'dip', { kg: 0, reps: 10 })],
    });
    expect(rowOf(result, 'triceps').volumeKg).toBe(810);
  });

  it('leaves every figure empty when the range has no complete week', () => {
    const result = figures({
      sessions: [session('now', '2026-12-08')],
      exercises,
      sets: [set('now', 'bench')],
    });
    expect(result.hasSessions).toBe(true);
    expect(result.completeWeekCount).toBe(0);
    for (const row of result.rows) {
      expect(row.hardTenths).toBeNull();
      expect(row.volumeKg).toBeNull();
    }
  });

  it('reports no session when the range weeks hold none', () => {
    const result = figures({ sessions: [], exercises, sets: [] });
    expect(result.hasSessions).toBe(false);
  });
});

describe('muscleFigures previous window', () => {
  const exercises = [exercise('bench', 'chest')];

  it('compares with the same number of weeks just before the range', () => {
    // 4w range: complete weeks 16, 23 and 30 Nov; the four weeks before start on 19 Oct.
    const before = ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'].map((date, index) =>
      session(`p${index}`, date),
    );
    const now = ['2026-11-16', '2026-11-23', '2026-11-30'].map((date, index) =>
      session(`n${index}`, date),
    );
    const result = figures(
      {
        sessions: [...before, ...now],
        exercises,
        sets: [
          ...before.flatMap((entry) => [set(entry.id, 'bench'), set(entry.id, 'bench')]),
          ...now.flatMap((entry) => [
            set(entry.id, 'bench'),
            set(entry.id, 'bench'),
            set(entry.id, 'bench'),
          ]),
        ],
      },
      6,
      '4w',
    );
    expect(result.hasComparison).toBe(true);
    expect(rowOf(result, 'chest').hardTenths).toBe(30);
    expect(rowOf(result, 'chest').previousHardTenths).toBe(20);
    expect(rowOf(result, 'back').previousHardTenths).toBe(0);
  });

  it('has no previous values when no week remains before the range', () => {
    const result = figures({
      sessions: [session('s1', '2026-11-23'), session('s2', '2026-11-30')],
      exercises,
      sets: [set('s1', 'bench')],
    });
    expect(result.hasComparison).toBe(false);
    for (const row of result.rows) {
      expect(row.previousHardTenths).toBeNull();
      expect(row.previousVolumeKg).toBeNull();
    }
  });

  it('has no comparison when the window before holds weeks but no session', () => {
    // The first session ever is 20 weeks back; the 4 weeks before the range are all empty.
    const result = figures(
      {
        sessions: [session('old', '2026-07-20'), session('n1', '2026-11-23')],
        exercises,
        sets: [set('old', 'bench'), set('n1', 'bench')],
      },
      6,
      '4w',
    );
    expect(result.hasComparison).toBe(false);
    expect(rowOf(result, 'chest').previousHardTenths).toBeNull();
  });
});

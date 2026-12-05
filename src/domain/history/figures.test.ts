import { describe, expect, it } from 'vitest';
import type { Exercise, SetEntry } from '../../db/schema';
import {
  durationMinutes,
  loadTypeLookup,
  sessionBodyweightCentikg,
  sessionFigures,
  volumeOf,
  workingSetCount,
} from './figures';

function set(id: string, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id,
    sessionId: 's',
    sessionExerciseId: 'c',
    exerciseId: 'bench',
    index: 0,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 0,
    ...patch,
  };
}

function exercise(id: string, loadType: Exercise['loadType']): Exercise {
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

const MIN = 60_000;

describe('workingSetCount', () => {
  it('counts normal and drop sets and not warm-ups', () => {
    const sets = [
      set('a', { kind: 'warmup' }),
      set('b', { kind: 'normal' }),
      set('c', { kind: 'drop' }),
    ];
    expect(workingSetCount(sets)).toBe(2);
  });

  it('is zero for no sets', () => {
    expect(workingSetCount([])).toBe(0);
  });
});

describe('durationMinutes', () => {
  it('rounds to the nearest minute', () => {
    expect(durationMinutes({ startedAt: 0, endedAt: 58 * MIN + 29_000 }, [])).toBe(58);
    expect(durationMinutes({ startedAt: 0, endedAt: 58 * MIN + 30_000 }, [])).toBe(59);
  });

  it('falls back to the last logged set when endedAt is null', () => {
    const sets = [set('a', { loggedAt: 10 * MIN }), set('b', { loggedAt: 30 * MIN })];
    expect(durationMinutes({ startedAt: 5 * MIN, endedAt: null }, sets)).toBe(25);
  });

  it('is zero with no sets and no endedAt', () => {
    expect(durationMinutes({ startedAt: 5 * MIN, endedAt: null }, [])).toBe(0);
  });

  it('is never negative', () => {
    expect(durationMinutes({ startedAt: 10 * MIN, endedAt: 5 * MIN }, [])).toBe(0);
  });
});

describe('loadTypeLookup', () => {
  it('reads the load type of known exercises and defaults the rest to external', () => {
    const lookup = loadTypeLookup([exercise('pullup', 'bodyweight'), undefined]);
    expect(lookup('pullup')).toBe('bodyweight');
    expect(lookup('missing')).toBe('external');
  });
});

describe('sessionBodyweightCentikg', () => {
  it('uses the entry in force on the session local date', () => {
    const entries = [
      { measuredAt: Date.UTC(2026, 10, 1, 12), weightCentikg: 8200 },
      { measuredAt: Date.UTC(2026, 11, 10, 12), weightCentikg: 8400 },
    ];
    const session = { localDate: '2026-12-01', timezone: 'UTC' };
    expect(sessionBodyweightCentikg(session, entries)).toBe(8200);
  });

  it('is 0 without any entry', () => {
    expect(sessionBodyweightCentikg({ localDate: '2026-12-01', timezone: 'UTC' }, [])).toBe(0);
  });
});

describe('volumeOf', () => {
  it('delegates to the shared volume math', () => {
    const sets = [set('a'), set('b', { kind: 'warmup' })];
    expect(volumeOf(sets, () => 'external', 0)).toBe(64000);
  });
});

describe('sessionFigures', () => {
  const session = {
    startedAt: 0,
    endedAt: 40 * MIN,
    localDate: '2026-12-01',
    timezone: 'UTC',
  };
  const bodyweights = [{ measuredAt: Date.UTC(2026, 10, 20, 12), weightCentikg: 8200 }];

  it('gives volume, working sets and duration for an external exercise', () => {
    const sets = [
      set('a', { index: 1 }),
      set('b', { index: 2 }),
      set('w', { index: 0, kind: 'warmup', weightCentikg: 4000, reps: 10 }),
    ];

    expect(sessionFigures({ session, sets, loadTypeOf: () => 'external', bodyweights })).toEqual({
      volumeCentikg: 128000,
      workingSets: 2,
      durationMinutes: 40,
    });
  });

  it('adds the bodyweight in force to a bodyweight exercise per rep, plus the added load', () => {
    const sets = [set('p', { exerciseId: 'pullup', weightCentikg: 2000, reps: 5 })];

    const figures = sessionFigures({
      session,
      sets,
      loadTypeOf: loadTypeLookup([exercise('pullup', 'bodyweight')]),
      bodyweights,
    });

    expect(figures.volumeCentikg).toBe((8200 + 2000) * 5);
  });
});

import { describe, expect, it } from 'vitest';
import type { Baseline } from '../../db/comparisonRepo';
import type { Bodyweight, Exercise, Session, SetEntry } from '../../db/schema';
import type { SessionCard, SessionView } from '../../db/sessionRepo';
import { sessionFigures } from '../history/figures';
import { buildSessionRecap } from './sessionRecap';

const MINUTE = 60_000;

function exercise(id: string, loadType: Exercise['loadType'] = 'external'): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    nameKey: `exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: Date.UTC(2026, 11, 5, 18, 0),
    endedAt: Date.UTC(2026, 11, 5, 18, 0) + 30 * MINUTE,
    localDate: '2026-12-05',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

let counter = 0;

function set(
  sessionId: string,
  exerciseId: string,
  weightCentikg: number,
  reps: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  counter += 1;
  return {
    id: `s${counter}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exerciseId}`,
    exerciseId,
    index: counter,
    weightCentikg,
    reps,
    rirHalves: 2,
    kind,
    loggedAt: counter,
  };
}

function card(
  sessionId: string,
  order: number,
  row: Exercise | undefined,
  sets: SetEntry[],
  exerciseId = row?.id ?? 'ghost',
): SessionCard {
  return {
    sessionExercise: {
      id: `${sessionId}-${exerciseId}`,
      sessionId,
      exerciseId,
      order,
      slotId: null,
      swappedFromExerciseId: null,
    },
    exercise: row,
    sets,
  };
}

function view(current: Session, cards: SessionCard[]): SessionView {
  return { session: current, cards };
}

function baselineOf(
  base: Session,
  sets: SetEntry[],
  exercises: Exercise[] = [exercise('bench')],
): Baseline {
  return { session: base, sets, exercises: new Map(exercises.map((row) => [row.id, row])) };
}

describe('buildSessionRecap', () => {
  it('carries the same figures as sessionFigures of the view', () => {
    const bench = exercise('bench');
    const current = session('cur');
    const sets = [set('cur', 'bench', 8_000, 8), set('cur', 'bench', 8_000, 8)];
    const recap = buildSessionRecap({
      view: view(current, [card('cur', 0, bench, sets)]),
      bodyweights: [],
      hardSetMaxRirHalves: 6,
      baseline: null,
      histories: new Map(),
    });

    expect(recap.figures).toEqual(
      sessionFigures({ session: current, sets, loadTypeOf: () => 'external', bodyweights: [] }),
    );
    expect(recap.hardSetMaxRirHalves).toBe(6);
  });

  it('gives each exercise its as-of figures and baseline from the histories', () => {
    const bench = exercise('bench');
    const earlier = session('old', { startedAt: Date.UTC(2026, 11, 1, 18, 0) });
    const current = session('cur');
    const recap = buildSessionRecap({
      view: view(current, [card('cur', 0, bench, [set('cur', 'bench', 8_500, 8)])]),
      bodyweights: [],
      hardSetMaxRirHalves: 6,
      baseline: null,
      histories: new Map([
        ['bench', { sessions: [{ session: earlier, sets: [set('old', 'bench', 8_000, 8)] }] }],
      ]),
    });

    const asOf = recap.exercises[0]?.asOf;
    expect(asOf?.figures.volumeCentikg).toBe(68_000);
    expect(asOf?.baseline?.session.id).toBe('old');
    expect(asOf?.baseline?.figures.volumeCentikg).toBe(64_000);
  });

  it('leaves a card without sets out and keeps the session card order', () => {
    const bench = exercise('bench');
    const row = exercise('row');
    const squat = exercise('squat');
    const current = session('cur');
    const recap = buildSessionRecap({
      view: view(current, [
        card('cur', 0, bench, [set('cur', 'bench', 8_000, 8)]),
        card('cur', 1, row, []),
        card('cur', 2, squat, [set('cur', 'squat', 10_000, 5)]),
      ]),
      bodyweights: [],
      hardSetMaxRirHalves: 6,
      baseline: null,
      histories: new Map(),
    });

    expect(recap.exercises.map((entry) => entry.card.sessionExercise.exerciseId)).toEqual([
      'bench',
      'squat',
    ]);
  });

  it('counts an exercise with a missing row as external', () => {
    const current = session('cur');
    const recap = buildSessionRecap({
      view: view(current, [card('cur', 0, undefined, [set('cur', 'ghost', 5_000, 5)])]),
      bodyweights: [],
      hardSetMaxRirHalves: 6,
      baseline: null,
      histories: new Map(),
    });

    expect(recap.exercises[0]?.loadType).toBe('external');
  });

  describe('comparison', () => {
    it('computes the deltas from the displayed rounded values', () => {
      const bench = exercise('bench');
      const current = session('cur');
      // 1,280.49 kg shows as 1,280; the baseline's 849.50 kg shows as 850: +430, not wholeKg(430.99).
      const currentSets = [set('cur', 'bench', 128_049, 1)];
      const base = session('base', { startedAt: Date.UTC(2026, 11, 3, 18, 0) });
      const baseSets = [set('base', 'bench', 84_950, 1)];
      const recap = buildSessionRecap({
        view: view(current, [card('cur', 0, bench, currentSets)]),
        bodyweights: [],
        hardSetMaxRirHalves: 6,
        histories: new Map(),
        baseline: baselineOf(base, baseSets),
      });

      expect(recap.comparison).toMatchObject({ kind: 'baseline', volumeDiffKg: 430 });
    });

    it('reports the set and minute differences and the baseline identity', () => {
      const bench = exercise('bench');
      const current = session('cur'); // 30 minutes, 1 working set
      const base = session('base', {
        startedAt: Date.UTC(2026, 11, 3, 18, 0),
        endedAt: Date.UTC(2026, 11, 3, 18, 0) + 30 * MINUTE,
        localDate: '2026-12-03',
      });
      const recap = buildSessionRecap({
        view: view(current, [card('cur', 0, bench, [set('cur', 'bench', 8_000, 8)])]),
        bodyweights: [],
        hardSetMaxRirHalves: 6,
        histories: new Map(),
        baseline: baselineOf(base, [
          set('base', 'bench', 8_000, 8),
          set('base', 'bench', 8_000, 8),
        ]),
      });

      expect(recap.comparison).toEqual({
        kind: 'baseline',
        baselineId: 'base',
        label: 'Push',
        localDate: '2026-12-03',
        volumeDiffKg: -640,
        setsDiff: -1,
        minutesDiff: 0,
      });
    });

    it("values the baseline with the bodyweight on the baseline's own date", () => {
      const pullUp = exercise('pullup', 'bodyweight');
      const bodyweights: Bodyweight[] = [
        { id: 'w1', measuredAt: Date.UTC(2026, 10, 1), weightCentikg: 8_000 },
        { id: 'w2', measuredAt: Date.UTC(2026, 11, 1), weightCentikg: 9_000 },
      ];
      const current = session('cur'); // 2026-12-05: 90 kg
      const base = session('base', {
        startedAt: Date.UTC(2026, 10, 15, 18, 0),
        endedAt: Date.UTC(2026, 10, 15, 18, 30),
        localDate: '2026-11-15', // 80 kg
      });
      const recap = buildSessionRecap({
        view: view(current, [card('cur', 0, pullUp, [set('cur', 'pullup', 0, 10)])]),
        bodyweights,
        hardSetMaxRirHalves: 6,
        histories: new Map(),
        baseline: baselineOf(base, [set('base', 'pullup', 0, 10)], [pullUp]),
      });

      // 900 kg against 800 kg; valuing both with 90 kg would give 0.
      expect(recap.comparison).toMatchObject({ kind: 'baseline', volumeDiffKg: 100 });
    });

    it("is 'first' for a labelled session without a baseline", () => {
      const recap = buildSessionRecap({
        view: view(session('cur'), []),
        bodyweights: [],
        hardSetMaxRirHalves: 6,
        baseline: null,
        histories: new Map(),
      });

      expect(recap.comparison).toEqual({ kind: 'first', label: 'Push' });
    });

    it("is 'none' for an unlabeled session", () => {
      const recap = buildSessionRecap({
        view: view(session('cur', { label: '', labelKey: '' }), []),
        bodyweights: [],
        hardSetMaxRirHalves: 6,
        baseline: null,
        histories: new Map(),
      });

      expect(recap.comparison).toEqual({ kind: 'none' });
    });
  });
});

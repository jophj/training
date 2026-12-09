import { describe, expect, it } from 'vitest';
import type { Bodyweight, Session, SetEntry } from '../../db/schema';
import { exerciseAsOf } from './exerciseAsOf';

function session(id: string, startedAt: number, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1_000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function entry(sessionId: string, index: number, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: `${sessionId}-${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}-se`,
    exerciseId: 'bench',
    index,
    weightCentikg: 8_000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: index,
    ...patch,
  };
}

function entryOf(s: Session, sets: SetEntry[]) {
  return { session: s, sets };
}

describe('exerciseAsOf', () => {
  it('takes the baseline from another label: the newest earlier session with the exercise (D-07)', () => {
    const a = session('A', 1_000, { label: 'Pull', labelKey: 'pull' });
    const b = session('B', 2_000);
    const result = exerciseAsOf({
      session: b,
      sets: [entry('B', 0, { weightCentikg: 8_500 })],
      loadType: 'external',
      history: { sessions: [entryOf(a, [entry('A', 0)]), entryOf(b, [entry('B', 0)])] },
      bodyweights: [],
    });

    expect(result.baseline?.session.id).toBe('A');
    expect(result.baseline?.figures.volumeCentikg).toBe(64_000);
    expect(result.figures.volumeCentikg).toBe(68_000);
  });

  it('never takes a later session as the baseline, whether or not it exists', () => {
    const a = session('A', 1_000);
    const b = session('B', 2_000);
    const c = session('C', 3_000);
    const history = (sessions: Session[]) => ({
      sessions: sessions.map((s) => entryOf(s, [entry(s.id, 0)])),
    });
    const of = (sessions: Session[]) =>
      exerciseAsOf({
        session: b,
        sets: [entry('B', 0)],
        loadType: 'external',
        history: history(sessions),
        bodyweights: [],
      });

    const before = of([a, b]);
    const after = of([a, b, c]);

    expect(before.baseline?.session.id).toBe('A');
    expect(after.baseline?.session.id).toBe('A');
    expect(after).toEqual(before);
  });

  it('has no baseline when no earlier session holds the exercise (D-09)', () => {
    const b = session('B', 2_000);
    const result = exerciseAsOf({
      session: b,
      sets: [entry('B', 0)],
      loadType: 'external',
      history: { sessions: [entryOf(b, [entry('B', 0)])] },
      bodyweights: [],
    });

    expect(result.baseline).toBeNull();
  });

  it('counts a warm-up-only earlier session as the baseline, with no volume and no e1RM (A4)', () => {
    const a = session('A', 1_000);
    const b = session('B', 2_000);
    const result = exerciseAsOf({
      session: b,
      sets: [entry('B', 0)],
      loadType: 'external',
      history: { sessions: [entryOf(a, [entry('A', 0, { kind: 'warmup' })])] },
      bodyweights: [],
    });

    expect(result.baseline?.session.id).toBe('A');
    expect(result.baseline?.figures.volumeCentikg).toBe(0);
    expect(result.baseline?.figures.topE1rmTenths).toBeNull();
  });

  it('treats an equal startedAt by id: a smaller id is earlier, a larger id is not', () => {
    const small = session('a', 5_000);
    const mid = session('b', 5_000);
    const large = session('c', 5_000);
    const history = {
      sessions: [small, mid, large].map((s) => entryOf(s, [entry(s.id, 0)])),
    };
    const baselineOf = (current: Session) =>
      exerciseAsOf({
        session: current,
        sets: [entry(current.id, 0)],
        loadType: 'external',
        history,
        bodyweights: [],
      }).baseline?.session.id;

    expect(baselineOf(mid)).toBe('a');
    expect(baselineOf(large)).toBe('b');
    expect(baselineOf(small)).toBeUndefined();
  });

  it('picks the newest of several earlier sessions', () => {
    const [a, b, c] = [session('A', 1_000), session('B', 2_000), session('C', 3_000)];
    const result = exerciseAsOf({
      session: c,
      sets: [entry('C', 0)],
      loadType: 'external',
      history: {
        sessions: [a, b].map((s) => entryOf(s, [entry(s.id, 0)])),
      },
      bodyweights: [],
    });

    expect(result.baseline?.session.id).toBe('B');
  });

  it('gives no e1RM for a session whose only working set has more than 10 effective reps', () => {
    const b = session('B', 2_000);
    const result = exerciseAsOf({
      session: b,
      sets: [entry('B', 0, { reps: 12, rirHalves: 0 })],
      loadType: 'external',
      history: { sessions: [] },
      bodyweights: [],
    });

    expect(result.figures.topE1rmTenths).toBeNull();
    expect(result.figures.volumeCentikg).toBe(96_000);
  });

  it('marks a bodyweight exercise without a bodyweight setting as unknown, and not with one', () => {
    const b = session('B', 2_000);
    const sets = [entry('B', 0, { weightCentikg: 0 })];
    const unknown = exerciseAsOf({
      session: b,
      sets,
      loadType: 'bodyweight',
      history: { sessions: [] },
      bodyweights: [],
    });
    const bodyweights: Bodyweight[] = [{ id: 'setting', measuredAt: 0, weightCentikg: 8_000 }];
    const known = exerciseAsOf({
      session: b,
      sets,
      loadType: 'bodyweight',
      history: { sessions: [] },
      bodyweights,
    });

    expect(unknown.bodyweightUnknown).toBe(true);
    expect(unknown.figures.volumeCentikg).toBe(0);
    expect(known.bodyweightUnknown).toBe(false);
    expect(known.figures.volumeCentikg).toBe(8 * 8_000);
  });

  it('is never unknown for an external exercise', () => {
    const result = exerciseAsOf({
      session: session('B', 2_000),
      sets: [entry('B', 0)],
      loadType: 'external',
      history: { sessions: [] },
      bodyweights: [],
    });

    expect(result.bodyweightUnknown).toBe(false);
  });

  it('tags the set beating the earlier best e1RM and heaviest set (D-04)', () => {
    const a = session('A', 1_000);
    const b = session('B', 2_000);
    const result = exerciseAsOf({
      session: b,
      sets: [entry('B', 0, { weightCentikg: 9_000 })],
      loadType: 'external',
      history: { sessions: [entryOf(a, [entry('A', 0)])] },
      bodyweights: [],
    });

    expect(result.tags.get('B-0')).toEqual(['bestE1rm', 'heaviest']);
  });
});

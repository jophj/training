import { describe, expect, it } from 'vitest';
import type { Bodyweight, Session, SetEntry } from '../../db/schema';
import { e1rmSeries } from '../stats/e1rmSeries';
import { exerciseSessions, exerciseTrend } from '../stats/exerciseHistory';
import { exerciseAsOf, improves, type RecordTagKind } from './exerciseAsOf';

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
});

describe('improves', () => {
  it.each([
    [[105], [100], true],
    [[100], [100], false],
    [[99], [100], false],
    [[100], null, false],
    [[80, 9], [80, 8], true],
    [[80, 8], [80, 8], false],
    [[82, 1], [80, 12], true],
    [[80, 12], [82, 1], false],
  ] as const)('improves(%j, %j) is %s', (current, earlier, expected) => {
    expect(improves(current, earlier)).toBe(expected);
  });
});

describe('record tags', () => {
  type Spec = Partial<SetEntry>;

  /** The tags of the session `current` given the earlier sessions, as `setIndex: [kinds]`. */
  function tagsOf(
    current: Spec[],
    earlier: Spec[][] = [],
    later: Spec[][] = [],
  ): Record<number, readonly RecordTagKind[]> {
    const all = [...earlier, current, ...later].map((specs, n) => {
      const s = session(`S${n}`, 1_000 * (n + 1));
      return entryOf(
        s,
        specs.map((spec, index) => entry(s.id, index, spec)),
      );
    });
    const mine = all[earlier.length];
    if (mine === undefined) throw new Error('missing current session');
    const result = exerciseAsOf({
      session: mine.session,
      sets: mine.sets,
      loadType: 'external',
      history: { sessions: all },
      bodyweights: [],
    });
    const out: Record<number, readonly RecordTagKind[]> = {};
    mine.sets.forEach((set, index) => {
      const tags = result.tags.get(set.id);
      if (tags !== undefined) out[index] = tags;
    });
    return out;
  }

  const kg = (n: number) => n * 100;

  it('gives no tag the first time the exercise is done (D-09)', () => {
    expect(tagsOf([{ weightCentikg: kg(100) }])).toEqual({});
  });

  it('gives no tag when the earlier sessions held warm-ups only (A2)', () => {
    expect(tagsOf([{ weightCentikg: kg(100) }], [[{ kind: 'warmup' }]])).toEqual({});
  });

  it('gives no bestE1rm to a tie with an earlier session (A1)', () => {
    expect(tagsOf([{ weightCentikg: kg(80) }], [[{ weightCentikg: kg(80) }]])).toEqual({});
  });

  it('tags one set when it beats the earlier best e1RM, the lower index on an in-session tie', () => {
    const tags = tagsOf(
      [{ weightCentikg: kg(85) }, { weightCentikg: kg(85) }],
      [[{ weightCentikg: kg(80) }]],
    );
    expect(tags).toEqual({ 0: ['bestE1rm', 'heaviest'] });
  });

  it('tags the heaviest by more reps at the same load, and not by a repeat or a lighter set', () => {
    const earlier = [[{ weightCentikg: kg(85), reps: 4, rirHalves: 4 }]];
    expect(tagsOf([{ weightCentikg: kg(85), reps: 5, rirHalves: 4 }], earlier)[0]).toContain(
      'heaviest',
    );
    expect(tagsOf([{ weightCentikg: kg(85), reps: 4, rirHalves: 4 }], earlier)).toEqual({});
    expect(tagsOf([{ weightCentikg: kg(80), reps: 15, rirHalves: 0 }], earlier)).toEqual({});
  });

  it('tags the heaviest alone when no set is e1RM-eligible, and the e1RM reads no value', () => {
    const b = session('B', 2_000);
    const sets = [entry('B', 0, { weightCentikg: kg(90), reps: 12, rirHalves: 0 })];
    const a = session('A', 1_000);
    const result = exerciseAsOf({
      session: b,
      sets,
      loadType: 'external',
      history: { sessions: [entryOf(a, [entry('A', 0)]), entryOf(b, sets)] },
      bodyweights: [],
    });

    expect(result.tags.get('B-0')).toEqual(['heaviest']);
    expect(result.figures.topE1rmTenths).toBeNull();
  });

  it('puts bestE1rm before heaviest on a set holding both', () => {
    expect(tagsOf([{ weightCentikg: kg(90) }], [[{ weightCentikg: kg(80) }]])).toEqual({
      0: ['bestE1rm', 'heaviest'],
    });
  });

  it('can split the two records over two sets', () => {
    // Set 0: heavier, fewer reps, lower e1RM; set 1: lighter, more reps, higher e1RM.
    const tags = tagsOf(
      [
        { weightCentikg: kg(100), reps: 1, rirHalves: 0 },
        { weightCentikg: kg(90), reps: 6, rirHalves: 0 },
      ],
      [[{ weightCentikg: kg(80), reps: 5, rirHalves: 0 }]],
    );
    expect(tags).toEqual({ 0: ['heaviest'], 1: ['bestE1rm'] });
  });

  it('never tags a warm-up, however heavy, and never tags a 0-rep set', () => {
    const tags = tagsOf(
      [
        { weightCentikg: kg(200), reps: 5, kind: 'warmup' },
        { weightCentikg: kg(300), reps: 0, rirHalves: 0 },
        { weightCentikg: kg(85) },
      ],
      [[{ weightCentikg: kg(80) }]],
    );
    expect(tags).toEqual({ 2: ['bestE1rm', 'heaviest'] });
  });

  it('keeps the tags of a session when a later session beats them (D-08)', () => {
    const earlier = [[{ weightCentikg: kg(100) }]];
    const current = [{ weightCentikg: kg(105) }];
    const without = tagsOf(current, earlier);
    const withLater = tagsOf(current, earlier, [[{ weightCentikg: kg(120) }]]);

    expect(without).toEqual({ 0: ['bestE1rm', 'heaviest'] });
    expect(withLater).toEqual(without);
  });

  it('tags an earlier record only while it is a record: A none, B tagged, C not, A unchanged', () => {
    const a = [{ weightCentikg: kg(100) }];
    const b = [{ weightCentikg: kg(105) }];
    const c = [{ weightCentikg: kg(102) }];

    expect(tagsOf(a)).toEqual({});
    expect(tagsOf(b, [a])).toEqual({ 0: ['bestE1rm', 'heaviest'] });
    expect(tagsOf(c, [a, b])).toEqual({});
    expect(tagsOf(a, [], [b, c])).toEqual({});
  });

  it('agrees with the Stats trend best for the newest session (Phase 5 parity)', () => {
    const scenarios: Spec[][][] = [
      [[{ weightCentikg: kg(80) }], [{ weightCentikg: kg(85) }]],
      [[{ weightCentikg: kg(85) }], [{ weightCentikg: kg(85) }]],
      [[{ weightCentikg: kg(85) }], [{ weightCentikg: kg(80) }]],
      [
        [{ weightCentikg: kg(80) }],
        [{ weightCentikg: kg(90) }],
        [{ weightCentikg: kg(88) }, { weightCentikg: kg(95), reps: 3, rirHalves: 2 }],
      ],
      [[{ weightCentikg: kg(80) }], [{ weightCentikg: kg(120), reps: 12, rirHalves: 0 }]],
    ];
    for (const scenario of scenarios) {
      const sessions = scenario.map((specs, n) => {
        const s = session(`S${n}`, 1_000 * (n + 1));
        return entryOf(
          s,
          specs.map((spec, index) => entry(s.id, index, spec)),
        );
      });
      const newest = sessions[sessions.length - 1];
      if (newest === undefined) throw new Error('empty scenario');
      const views = exerciseSessions({ sessions, bodyweights: [] }, 'external');
      const trend = exerciseTrend(views, 'external');
      const earlierEligible = e1rmSeries(
        views.filter((view) => view.session.id !== newest.session.id),
        'external',
      );
      const result = exerciseAsOf({
        session: newest.session,
        sets: newest.sets,
        loadType: 'external',
        history: { sessions },
        bodyweights: [],
      });
      const tagged = [...result.tags.values()].some((kinds) => kinds.includes('bestE1rm'));
      const expected = trend.best?.session.id === newest.session.id && earlierEligible.length > 0;
      expect(tagged).toBe(expected);
    }
  });
});

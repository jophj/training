import { describe, expect, it } from 'vitest';
import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { Bodyweight, Session, SetEntry } from '../../db/schema';
import { exerciseSessions } from './exerciseHistory';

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

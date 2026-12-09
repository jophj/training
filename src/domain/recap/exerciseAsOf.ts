import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { Bodyweight, LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from '../stats/bodyweight';
import { type ExerciseFigures, exerciseFigures } from '../stats/exerciseComparison';
import { exerciseSessions } from '../stats/exerciseHistory';
import { startedBefore } from './order';

// One exercise of a recap as of its session (D-07): its figures, and the baseline the figures are
// compared with, which is the newest finished session before this one that contains the exercise,
// under any label, warm-up-only sessions included (A4). Nothing is stored: later sessions never
// enter the fold, so a recap's baselines change only when this session or an earlier one is edited.

/** A record a set can hold (D-04): filled by the record-tag fold; empty until then. */
export type RecordTagKind = 'bestE1rm' | 'heaviest';

export type ExerciseAsOf = {
  /** The exercise's figures in this session, from the same fold as the live card and Stats (D-03). */
  figures: ExerciseFigures;
  /** A bodyweight exercise with no bodyweight setting: a zero figure is "not known" (Pitfall 5). */
  bodyweightUnknown: boolean;
  /** The exercise's last time before this session, or null the first time (D-09). */
  baseline: { session: Session; figures: ExerciseFigures } | null;
  /** Record tags by set id. */
  tags: ReadonlyMap<string, readonly RecordTagKind[]>;
};

export type ExerciseAsOfInput = {
  session: Session;
  /** The exercise's sets in this session, in set order. */
  sets: readonly SetEntry[];
  loadType: LoadType;
  /** The exercise's finished sessions (`loadExerciseHistory`), any order. */
  history: Pick<ExerciseHistoryInput, 'sessions'>;
  bodyweights: readonly Bodyweight[];
};

/** Folds one exercise of a finished session into its recap figures and baseline. Pure. */
export function exerciseAsOf(input: ExerciseAsOfInput): ExerciseAsOf {
  const { session, sets, loadType, history, bodyweights } = input;
  const bodyweight = bodyweightOnOrBefore(bodyweights, session.localDate, session.timezone);
  const figures = exerciseFigures(sets, loadType, bodyweight.weightCentikg);

  // The earlier sessions of this exercise, newest first. The session itself, later sessions and
  // sessions that started at the same instant with a larger id are not earlier.
  const views = exerciseSessions(
    {
      sessions: history.sessions.filter((entry) => startedBefore(entry.session, session)),
      bodyweights: [...bodyweights],
    },
    loadType,
  );
  const last = views[0];
  const baseline =
    last === undefined
      ? null
      : {
          session: last.session,
          figures: exerciseFigures(last.sets, loadType, last.bodyweightCentikg),
        };

  return {
    figures,
    bodyweightUnknown: loadType === 'bodyweight' && !bodyweight.known,
    baseline,
    tags: new Map(),
  };
}

import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { Bodyweight, LoadType, Session, SetEntry } from '../../db/schema';
import { bodyweightOnOrBefore } from '../stats/bodyweight';
import { sessionTopSet } from '../stats/e1rmSeries';
import { type ExerciseFigures, exerciseFigures } from '../stats/exerciseComparison';
import {
  type ExerciseSessionView,
  exerciseBests,
  exerciseSessions,
  exerciseTrend,
} from '../stats/exerciseHistory';
import { isCountableSet } from '../stats/statsBase';
import { effectiveLoadCentikg } from '../stats/volume';
import { startedBefore } from './order';

// One exercise of a recap as of its session (D-07): its figures, and the baseline the figures are
// compared with, which is the newest finished session before this one that contains the exercise,
// under any label, warm-up-only sessions included (A4). Nothing is stored: later sessions never
// enter the fold, so a recap's baselines change only when this session or an earlier one is edited.

/** A record a set can hold (D-04): the exercise's best e1RM, or its heaviest working set. */
export type RecordTagKind = 'bestE1rm' | 'heaviest';

/**
 * Whether `current` is a strict improvement over a non-null earlier best: strict lexicographic
 * greater-than, so `[load, reps]` compares load first and reps on a tie. False when there is no
 * earlier best (A2: nothing earlier to beat means no tag).
 *
 * This is the only place the tag strictness lives (A1, D-08 costly). D-08 read literally ("if no
 * earlier session's set beat it") would also tag an exact tie; the user locked the strict reading
 * on 2026-12-09 (06-UI-SPEC assumption #16): a tie keeps the earlier holder's tag. Changing the
 * rule later is a one-line change here.
 */
export function improves(current: readonly number[], earlier: readonly number[] | null): boolean {
  if (earlier === null) return false;
  for (let i = 0; i < current.length; i++) {
    const now = current[i] ?? 0;
    const before = earlier[i] ?? 0;
    if (now !== before) return now > before;
  }
  return false;
}

export type ExerciseAsOf = {
  /** The exercise's figures in this session, from the same fold as the live card and Stats (D-03). */
  figures: ExerciseFigures;
  /** A bodyweight exercise with no bodyweight setting: a zero figure is "not known" (Pitfall 5). */
  bodyweightUnknown: boolean;
  /** The exercise's last time before this session, or null the first time (D-09). */
  baseline: { session: Session; figures: ExerciseFigures } | null;
  /** Record tags by set id as of this session (D-08), 'bestE1rm' before 'heaviest'. */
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
    tags: recordTags(sets, loadType, bodyweight.weightCentikg, views),
  };
}

/**
 * The record tags of one session's exercise (D-04, D-08, D-09): the set holding the best e1RM and
 * the set holding the heaviest working set, each only when it strictly beats the earlier best.
 * `earlierViews` holds only sessions before this one, so a later session never changes a tag.
 */
function recordTags(
  sets: readonly SetEntry[],
  loadType: LoadType,
  bodyweightCentikg: number,
  earlierViews: readonly ExerciseSessionView[],
): Map<string, RecordTagKind[]> {
  const tags = new Map<string, RecordTagKind[]>();
  const add = (setId: string, kind: RecordTagKind) => {
    const list = tags.get(setId);
    if (list === undefined) tags.set(setId, [kind]);
    else list.push(kind);
  };
  if (earlierViews.length === 0) return tags;

  const loadOf = (set: SetEntry) =>
    effectiveLoadCentikg(loadType, set.weightCentikg, bodyweightCentikg);

  const earlierE1rm = exerciseTrend(earlierViews, loadType).best?.top.tenths;
  const top = sessionTopSet(sets, loadOf);
  if (top !== null && improves([top.tenths], earlierE1rm === undefined ? null : [earlierE1rm])) {
    add(top.set.id, 'bestE1rm');
  }

  const earlierHeaviest = exerciseBests(earlierViews, loadType).heaviest;
  let heaviest: { set: SetEntry; load: number } | null = null;
  for (const set of sets) {
    if (!isCountableSet(set)) continue;
    const load = loadOf(set);
    if (heaviest === null || improves([load, set.reps], [heaviest.load, heaviest.set.reps])) {
      heaviest = { set, load };
    }
  }
  if (
    heaviest !== null &&
    improves(
      [heaviest.load, heaviest.set.reps],
      earlierHeaviest === null ? null : [earlierHeaviest.loadCentikg, earlierHeaviest.set.reps],
    )
  ) {
    add(heaviest.set.id, 'heaviest');
  }
  return tags;
}

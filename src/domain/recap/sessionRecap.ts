import type { Baseline } from '../../db/comparisonRepo';
import type { ExerciseHistoryInput } from '../../db/exerciseHistoryRepo';
import type { Bodyweight, LoadType, Session } from '../../db/schema';
import type { SessionCard, SessionView } from '../../db/sessionRepo';
import { loadTypeLookup, type SessionFigures, sessionFigures } from '../history/figures';
import { meanRirTenths } from '../stats/avgRir';
import { bodyweightOnOrBefore } from '../stats/bodyweight';
import { isWorkingSet, wholeKg } from '../stats/volume';
import { type ExerciseAsOf, exerciseAsOf } from './exerciseAsOf';

// The pure composition of a session recap (06-RESEARCH Pattern 1). Nothing here is stored: the
// recap is folded from the rows on every read, so an edit shows in it at once (D-08).

/**
 * One exercise of the recap: its card (sets in set order), how its load counts, and its figures and
 * baseline as of this session (D-07).
 */
export type RecapExercise = {
  card: SessionCard;
  loadType: LoadType;
  asOf: ExerciseAsOf;
};

/**
 * How the session compares with the one before it (D-06). The deltas are computed from the displayed
 * rounded values (whole kg, integer sets, integer minutes), so the line never contradicts the
 * figures above it (D-05). 'first' is a labelled session with no earlier baseline (D-09); 'none' is
 * an unlabeled session, which is never compared (A5).
 */
export type RecapComparison =
  | {
      kind: 'baseline';
      baselineId: string;
      label: string;
      localDate: string;
      volumeDiffKg: number;
      setsDiff: number;
      minutesDiff: number;
    }
  | { kind: 'first'; label: string }
  | { kind: 'none' };

export type SessionRecap = {
  session: Session;
  /** The same figures edit mode shows: one fold for both modes (SC-2). */
  figures: SessionFigures;
  /** The cards that have at least one set, in session card order (D-01). */
  exercises: RecapExercise[];
  /** The hard-set RIR threshold in force now, in halves (D-02). */
  hardSetMaxRirHalves: number;
  /** The comparison with the session before this one, as of this session (D-06). */
  comparison: RecapComparison;
  /** The session's mean RIR in tenths (Phase 5 rule), or null without a countable set (D-01). */
  meanRirTenths: number | null;
  /** The baseline session's mean RIR in tenths; null without a baseline or a countable set. */
  baselineMeanRirTenths: number | null;
  /**
   * True when a working set is on a bodyweight exercise and no bodyweight is in force on the
   * session's date: the volume then counts added load only. The live volume card's own condition.
   */
  bodyweightMissing: boolean;
};

export type SessionRecapInput = {
  view: SessionView;
  bodyweights: readonly Bodyweight[];
  hardSetMaxRirHalves: number;
  /** The newest earlier finished session with the same label (`findBaselineBefore`), or null. */
  baseline: Baseline | null;
  /** Each exercise's finished sessions by exercise id (`loadExerciseHistory`); missing = none. */
  histories: ReadonlyMap<string, Pick<ExerciseHistoryInput, 'sessions'>>;
};

function compare(session: Session, figures: SessionFigures, input: SessionRecapInput) {
  const { baseline, bodyweights } = input;
  if (baseline === null) {
    return session.labelKey === ''
      ? ({ kind: 'none' } as const)
      : ({ kind: 'first', label: session.label } as const);
  }
  // The baseline is valued with its own date's bodyweight and its exercises' current load type.
  const base = sessionFigures({
    session: baseline.session,
    sets: baseline.sets,
    loadTypeOf: (id) => baseline.exercises.get(id)?.loadType ?? 'external',
    bodyweights,
  });
  return {
    kind: 'baseline',
    baselineId: baseline.session.id,
    label: baseline.session.label,
    localDate: baseline.session.localDate,
    volumeDiffKg: wholeKg(figures.volumeCentikg) - wholeKg(base.volumeCentikg),
    setsDiff: figures.workingSets - base.workingSets,
    minutesDiff: figures.durationMinutes - base.durationMinutes,
  } as const;
}

/** Folds one finished session's view into the recap. Pure. */
export function buildSessionRecap(input: SessionRecapInput): SessionRecap {
  const { view, bodyweights, hardSetMaxRirHalves, histories } = input;
  const { session, cards } = view;
  const loadTypeOf = loadTypeLookup(cards.map((card) => card.exercise));
  const allSets = cards.flatMap((card) => card.sets);
  const figures = sessionFigures({
    session,
    sets: allSets,
    loadTypeOf,
    bodyweights,
  });
  const exercises = cards
    .filter((card) => card.sets.length > 0)
    .map((card) => {
      const loadType = card.exercise?.loadType ?? 'external';
      return {
        card,
        loadType,
        asOf: exerciseAsOf({
          session,
          sets: card.sets,
          loadType,
          history: histories.get(card.sessionExercise.exerciseId) ?? { sessions: [] },
          bodyweights,
        }),
      };
    });
  return {
    session,
    figures,
    exercises,
    hardSetMaxRirHalves,
    comparison: compare(session, figures, input),
    meanRirTenths: meanRirTenths(allSets),
    baselineMeanRirTenths: input.baseline === null ? null : meanRirTenths(input.baseline.sets),
    bodyweightMissing:
      allSets.some(
        (entry) => isWorkingSet(entry) && loadTypeOf(entry.exerciseId) === 'bodyweight',
      ) && !bodyweightOnOrBefore(bodyweights, session.localDate, session.timezone).known,
  };
}

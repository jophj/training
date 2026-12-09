import type { Bodyweight, LoadType, Session } from '../../db/schema';
import type { SessionCard, SessionView } from '../../db/sessionRepo';
import { loadTypeLookup, type SessionFigures, sessionFigures } from '../history/figures';

// The pure composition of a session recap (06-RESEARCH Pattern 1). Nothing here is stored: the
// recap is folded from the rows on every read, so an edit shows in it at once (D-08).

/** One exercise of the recap: its card (sets in set order) and how its load counts. */
export type RecapExercise = {
  card: SessionCard;
  loadType: LoadType;
};

export type SessionRecap = {
  session: Session;
  /** The same figures edit mode shows: one fold for both modes (SC-2). */
  figures: SessionFigures;
  /** The cards that have at least one set, in session card order (D-01). */
  exercises: RecapExercise[];
  /** The hard-set RIR threshold in force now, in halves (D-02). */
  hardSetMaxRirHalves: number;
};

export type SessionRecapInput = {
  view: SessionView;
  bodyweights: readonly Bodyweight[];
  hardSetMaxRirHalves: number;
};

/** Folds one finished session's view into the recap. Pure. */
export function buildSessionRecap(input: SessionRecapInput): SessionRecap {
  const { view, bodyweights, hardSetMaxRirHalves } = input;
  const { session, cards } = view;
  const loadTypeOf = loadTypeLookup(cards.map((card) => card.exercise));
  const figures = sessionFigures({
    session,
    sets: cards.flatMap((card) => card.sets),
    loadTypeOf,
    bodyweights,
  });
  const exercises = cards
    .filter((card) => card.sets.length > 0)
    .map((card) => ({ card, loadType: card.exercise?.loadType ?? 'external' }));
  return { session, figures, exercises, hardSetMaxRirHalves };
}

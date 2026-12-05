import type { Bodyweight, Exercise, LoadType, Session, SetEntry } from '../../db/schema';
import { finishEndedAt } from '../session/lifecycle';
import { bodyweightOnOrBefore } from '../stats/bodyweight';
import { isWorkingSet, volumeCentikg } from '../stats/volume';

// The one adapter between Phase 4 surfaces and the Phase 3 volume and bodyweight functions, so the
// history list, the session detail and the saved-workout cards show the same numbers. Nothing here
// is stored on a row: every figure is computed on read (D-24, D-33).

/** The three numbers every history surface shows for a session. */
export type SessionFigures = {
  volumeCentikg: number;
  workingSets: number;
  durationMinutes: number;
};

/** Working sets are every set except a warm-up (normal and drop both count). */
export function workingSetCount(sets: readonly Pick<SetEntry, 'kind'>[]): number {
  return sets.filter(isWorkingSet).length;
}

/**
 * Minutes from start to end, to the nearest minute and never negative. A session with no stored
 * `endedAt` (an imported one) ends at its last logged set, and at its start when it has none.
 */
export function durationMinutes(
  session: Pick<Session, 'startedAt' | 'endedAt'>,
  sets: readonly Pick<SetEntry, 'loggedAt'>[],
): number {
  const end = session.endedAt ?? finishEndedAt(sets) ?? session.startedAt;
  return Math.max(0, Math.round((end - session.startedAt) / 60_000));
}

/** The bodyweight a session uses: the entry in force on its own date in its own time zone. */
export function sessionBodyweightCentikg(
  session: Pick<Session, 'localDate' | 'timezone'>,
  bodyweights: readonly Pick<Bodyweight, 'measuredAt' | 'weightCentikg'>[],
): number {
  return bodyweightOnOrBefore(bodyweights, session.localDate, session.timezone).weightCentikg;
}

/** Session volume in centikg: the Phase 3 sum over working sets. */
export function volumeOf(
  sets: readonly SetEntry[],
  loadTypeOf: (exerciseId: string) => LoadType,
  bodyweightCentikg: number,
): number {
  return volumeCentikg(sets, loadTypeOf, bodyweightCentikg);
}

/** Looks a load type up by exercise id; an exercise that is missing counts as external. */
export function loadTypeLookup(
  exercises: Iterable<Exercise | undefined>,
): (exerciseId: string) => LoadType {
  const types = new Map<string, LoadType>();
  for (const row of exercises) {
    if (row) {
      types.set(row.id, row.loadType);
    }
  }
  return (exerciseId) => types.get(exerciseId) ?? 'external';
}

export function sessionFigures(input: {
  session: Pick<Session, 'startedAt' | 'endedAt' | 'localDate' | 'timezone'>;
  sets: readonly SetEntry[];
  loadTypeOf: (exerciseId: string) => LoadType;
  bodyweights: readonly Pick<Bodyweight, 'measuredAt' | 'weightCentikg'>[];
}): SessionFigures {
  const { session, sets } = input;
  const bodyweight = sessionBodyweightCentikg(session, input.bodyweights);
  return {
    volumeCentikg: volumeOf(sets, input.loadTypeOf, bodyweight),
    workingSets: workingSetCount(sets),
    durationMinutes: durationMinutes(session, sets),
  };
}

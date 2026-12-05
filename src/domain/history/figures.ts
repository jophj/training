import type { Bodyweight, Exercise, LoadType, Session, SetEntry } from '../../db/schema';

/** The three numbers every history surface shows for a session, computed on read (D-24, D-33). */
export type SessionFigures = {
  volumeCentikg: number;
  workingSets: number;
  durationMinutes: number;
};

export function workingSetCount(_sets: readonly Pick<SetEntry, 'kind'>[]): number {
  throw new Error('not implemented');
}

export function durationMinutes(
  _session: Pick<Session, 'startedAt' | 'endedAt'>,
  _sets: readonly Pick<SetEntry, 'loggedAt'>[],
): number {
  throw new Error('not implemented');
}

export function sessionBodyweightCentikg(
  _session: Pick<Session, 'localDate' | 'timezone'>,
  _bodyweights: readonly Pick<Bodyweight, 'measuredAt' | 'weightCentikg'>[],
): number {
  throw new Error('not implemented');
}

export function volumeOf(
  _sets: readonly SetEntry[],
  _loadTypeOf: (exerciseId: string) => LoadType,
  _bodyweightCentikg: number,
): number {
  throw new Error('not implemented');
}

export function loadTypeLookup(
  _exercises: Iterable<Exercise | undefined>,
): (exerciseId: string) => LoadType {
  throw new Error('not implemented');
}

export function sessionFigures(_input: {
  session: Pick<Session, 'startedAt' | 'endedAt' | 'localDate' | 'timezone'>;
  sets: readonly SetEntry[];
  loadTypeOf: (exerciseId: string) => LoadType;
  bodyweights: readonly Pick<Bodyweight, 'measuredAt' | 'weightCentikg'>[];
}): SessionFigures {
  throw new Error('not implemented');
}

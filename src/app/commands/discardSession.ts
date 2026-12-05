import type { TrainingDb } from '../../db/schema';

export type DiscardOutcome =
  | { kind: 'discarded'; sets: number }
  | { kind: 'not_active' }
  | { kind: 'failed' };

// RED stub: the signature only, so the tests fail on their assertions. Implemented next.
export async function discardSession(
  _database: TrainingDb,
  _sessionId: string,
): Promise<DiscardOutcome> {
  return { kind: 'failed' };
}

import type { SetEntry, SetKind, TrainingDb } from '../../db/schema';

export type LogSetInput = {
  /** Minted when the Log sheet opens, so a double tap or a retry cannot write twice. */
  id: string;
  sessionId: string;
  sessionExerciseId: string;
  weightCentikg: number;
  reps: number;
  rirHalves: number;
  kind: SetKind;
};

export type LogSetOutcome =
  | { kind: 'logged'; set: SetEntry }
  | { kind: 'duplicate' }
  | { kind: 'not_active' }
  | { kind: 'not_found' }
  | { kind: 'invalid' }
  | { kind: 'failed' };

const KINDS: readonly SetKind[] = ['normal', 'warmup', 'drop'];

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isValid(input: LogSetInput): boolean {
  return (
    inRange(input.weightCentikg, 0, 50000) &&
    inRange(input.reps, 1, 50) &&
    inRange(input.rirHalves, 0, 10) &&
    KINDS.includes(input.kind)
  );
}

/**
 * Writes one set for a card of the active session. One read-write transaction checks the id (a
 * reused id is `duplicate`), the session (`not_active`), the card (`not_found`) and the values
 * (`invalid`), and computes the set's `index` from the card's existing sets, so two logs started
 * together still get distinct indexes. The row is persisted before this resolves.
 */
export async function logSet(
  database: TrainingDb,
  input: LogSetInput,
  now: () => number = Date.now,
): Promise<LogSetOutcome> {
  const tables = [database.sessions, database.sessionExercises, database.sets];
  try {
    return await database.transaction('rw', tables, async (): Promise<LogSetOutcome> => {
      if (await database.sets.get(input.id)) {
        return { kind: 'duplicate' };
      }
      const session = await database.sessions.get(input.sessionId);
      if (session?.status !== 'active') {
        return { kind: 'not_active' };
      }
      const card = await database.sessionExercises.get(input.sessionExerciseId);
      if (!card || card.sessionId !== input.sessionId) {
        return { kind: 'not_found' };
      }
      if (!isValid(input)) {
        return { kind: 'invalid' };
      }

      const existing = await database.sets.where('sessionExerciseId').equals(card.id).toArray();
      const index = existing.reduce((max, entry) => Math.max(max, entry.index), -1) + 1;
      const set: SetEntry = {
        id: input.id,
        sessionId: input.sessionId,
        sessionExerciseId: card.id,
        exerciseId: card.exerciseId,
        index,
        weightCentikg: input.weightCentikg,
        reps: input.reps,
        rirHalves: input.rirHalves,
        kind: input.kind,
        loggedAt: now(),
      };
      await database.sets.add(set);
      return { kind: 'logged', set };
    });
  } catch (error) {
    // Only the error name is logged: never a value, an exercise name or a label.
    console.warn('Set could not be saved:', error instanceof Error ? error.name : 'Error');
    return { kind: 'failed' };
  }
}

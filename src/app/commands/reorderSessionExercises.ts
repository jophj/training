import type { TrainingDb } from '../../db/schema';

export type ReorderOutcome =
  | { kind: 'reordered' }
  | { kind: 'unchanged' }
  | { kind: 'mismatch' }
  | { kind: 'not_active' }
  | { kind: 'failed' };

/**
 * Rewrites the order of an active session's cards to `orderedIds` (order 0..n-1). One read-write
 * transaction over sessions and cards: the session must be active (`not_active`) and `orderedIds`
 * must be exactly the session's card ids, each once (`mismatch`, so a list built from a stale view
 * never writes a partial order). The same sequence writes nothing (`unchanged`). Cards are compared
 * by `order`, then `id`, because imported data can carry equal orders. Only `order` is written:
 * `slotId`, `baseSlots` and every other field stay as they are.
 */
export async function reorderSessionExercises(
  database: TrainingDb,
  sessionId: string,
  orderedIds: readonly string[],
): Promise<ReorderOutcome> {
  try {
    return await database.transaction(
      'rw',
      [database.sessions, database.sessionExercises],
      async (): Promise<ReorderOutcome> => {
        const session = await database.sessions.get(sessionId);
        if (session?.status !== 'active') {
          return { kind: 'not_active' };
        }
        const cards = await database.sessionExercises
          .where('sessionId')
          .equals(sessionId)
          .toArray();
        cards.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

        const wanted = new Set(orderedIds);
        const sameSet =
          wanted.size === orderedIds.length &&
          orderedIds.length === cards.length &&
          cards.every((card) => wanted.has(card.id));
        if (!sameSet) {
          return { kind: 'mismatch' };
        }

        const currentOrder = new Map(cards.map((card) => [card.id, card.order]));
        const alreadyInOrder = cards.every((card, position) => orderedIds[position] === card.id);
        if (alreadyInOrder && cards.every((card, position) => card.order === position)) {
          return { kind: 'unchanged' };
        }

        for (const [position, id] of orderedIds.entries()) {
          if (currentOrder.get(id) !== position) {
            await database.sessionExercises.update(id, { order: position });
          }
        }
        return { kind: 'reordered' };
      },
    );
  } catch (error) {
    // Only the error name is logged: never an exercise name or a value.
    console.warn(
      'Exercises could not be reordered:',
      error instanceof Error ? error.name : 'Error',
    );
    return { kind: 'failed' };
  }
}

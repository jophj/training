import type { Template, TemplateSlot } from '../../db/schema';

/**
 * One offered difference between a saved workout and the session that started from it. The key is
 * a stable id (never an index) so a switch survives the list being filtered or re-derived.
 */
export type Change =
  | { kind: 'removed'; key: string; slotId: string; exerciseId: string }
  | { kind: 'swapped'; key: string; slotId: string; from: string; to: string }
  | { kind: 'added'; key: string; exerciseId: string; after: string | null }
  | { kind: 'reordered'; key: 'reordered'; order: string[] };

/** The part of a session card the diff needs; set values are never read. */
export type DiffCard = {
  id: string;
  slotId: string | null;
  exerciseId: string;
  order: number;
  hasSets: boolean;
};

function compareCards(a: DiffCard, b: DiffCard): number {
  return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Compares the slots a session started with against its cards, by slot id. Returned in the order
 * the Finish sheet lists them: removals, swaps, additions, then the order change.
 *
 * - A card left in place (with or without sets) is unchanged.
 * - A card with no slot (or a slot the base does not know) whose exercise equals a removed slot's
 *   exercise is that slot again, so "remove then add again" is at most an order change.
 * - An added exercise is offered only when it has at least one logged set.
 * - Removals alone never create an order change.
 */
export function diffTemplate(
  baseSlots: readonly TemplateSlot[],
  cards: readonly DiffCard[],
): Change[] {
  const sorted = [...cards].sort(compareCards);
  const baseById = new Map(baseSlots.map((slot) => [slot.slotId, slot]));

  // The effective slot of each card (card id → slot id), or null for an addition.
  const claimed = new Set<string>();
  const effective = new Map<string, string | null>();
  for (const card of sorted) {
    if (card.slotId !== null && baseById.has(card.slotId) && !claimed.has(card.slotId)) {
      claimed.add(card.slotId);
      effective.set(card.id, card.slotId);
    } else {
      effective.set(card.id, null);
    }
  }
  // Re-add pre-pass: a card without a slot takes over an unclaimed slot of the same exercise.
  for (const card of sorted) {
    if (effective.get(card.id) !== null) continue;
    const match = baseSlots.find(
      (slot) => !claimed.has(slot.slotId) && slot.exerciseId === card.exerciseId,
    );
    if (match) {
      claimed.add(match.slotId);
      effective.set(card.id, match.slotId);
    }
  }

  const cardBySlot = new Map<string, DiffCard>();
  for (const card of sorted) {
    const slotId = effective.get(card.id);
    if (slotId) cardBySlot.set(slotId, card);
  }

  const changes: Change[] = [];

  for (const slot of baseSlots) {
    if (!cardBySlot.has(slot.slotId)) {
      changes.push({
        kind: 'removed',
        key: `removed:${slot.slotId}`,
        slotId: slot.slotId,
        exerciseId: slot.exerciseId,
      });
    }
  }

  for (const slot of baseSlots) {
    const card = cardBySlot.get(slot.slotId);
    if (card && card.exerciseId !== slot.exerciseId) {
      changes.push({
        kind: 'swapped',
        key: `swapped:${slot.slotId}`,
        slotId: slot.slotId,
        from: slot.exerciseId,
        to: card.exerciseId,
      });
    }
  }

  const addedKeys = new Set<string>();
  let anchor: string | null = null;
  for (const card of sorted) {
    const slotId = effective.get(card.id) ?? null;
    if (slotId !== null) {
      anchor = slotId;
      continue;
    }
    if (!card.hasSets || addedKeys.has(card.exerciseId)) continue;
    addedKeys.add(card.exerciseId);
    changes.push({
      kind: 'added',
      key: `added:${card.exerciseId}`,
      exerciseId: card.exerciseId,
      after: anchor,
    });
  }

  const sessionOrder = sorted
    .map((card) => effective.get(card.id) ?? null)
    .filter((slotId): slotId is string => slotId !== null);
  const survivingBase = baseSlots
    .map((slot) => slot.slotId)
    .filter((slotId) => cardBySlot.has(slotId));
  if (sessionOrder.some((slotId, index) => slotId !== survivingBase[index])) {
    changes.push({ kind: 'reordered', key: 'reordered', order: sessionOrder });
  }

  return changes;
}

/**
 * The changes still worth offering against the workout as it is now (it may have been edited
 * since the session started): slots that are gone are dropped, so are additions already present
 * and an order change the workout already follows. Both the Finish sheet and the finish
 * transaction use this, the transaction being the authority.
 */
export function offeredChanges(
  template: Pick<Template, 'slots'>,
  baseSlots: readonly TemplateSlot[],
  cards: readonly DiffCard[],
): Change[] {
  const currentSlotIds = new Set(template.slots.map((slot) => slot.slotId));
  const currentExercises = new Set(template.slots.map((slot) => slot.exerciseId));
  const offered: Change[] = [];
  for (const change of diffTemplate(baseSlots, cards)) {
    switch (change.kind) {
      case 'removed':
      case 'swapped':
        if (currentSlotIds.has(change.slotId)) offered.push(change);
        break;
      case 'added':
        if (!currentExercises.has(change.exerciseId)) offered.push(change);
        break;
      case 'reordered': {
        const order = change.order.filter((slotId) => currentSlotIds.has(slotId));
        const currentOrder = template.slots
          .map((slot) => slot.slotId)
          .filter((slotId) => order.includes(slotId));
        if (order.some((slotId, index) => slotId !== currentOrder[index])) {
          offered.push({ ...change, order });
        }
        break;
      }
    }
  }
  return dropBlockedSwaps(template.slots, offered);
}

/**
 * Drops swaps that could never be applied: the target exercise sits in another current slot that
 * no offered removal or swap empties (an exercise added to the workout after the session started),
 * or an earlier swap already takes the same target. Whether a removal that does empty the holder is
 * switched on is not known here; applying resolves that against the final slot set.
 */
function dropBlockedSwaps(slots: readonly TemplateSlot[], changes: Change[]): Change[] {
  let kept = changes;
  for (;;) {
    const leaving = new Set<string>();
    for (const change of kept) {
      if (change.kind === 'removed' || change.kind === 'swapped') leaving.add(change.slotId);
    }
    const targets = new Set<string>();
    const blocked = kept.find((change) => {
      if (change.kind !== 'swapped') return false;
      const heldElsewhere = slots.some(
        (slot) =>
          slot.slotId !== change.slotId &&
          slot.exerciseId === change.to &&
          !leaving.has(slot.slotId),
      );
      if (heldElsewhere || targets.has(change.to)) return true;
      targets.add(change.to);
      return false;
    });
    if (!blocked) return kept;
    kept = kept.filter((change) => change !== blocked);
  }
}

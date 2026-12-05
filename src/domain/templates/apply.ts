import type { Template, TemplateSlot } from '../../db/schema';
import type { Change } from './diff';

function sameSlots(a: readonly TemplateSlot[], b: readonly TemplateSlot[]): boolean {
  return (
    a.length === b.length &&
    a.every((slot, i) => slot.slotId === b[i]?.slotId && slot.exerciseId === b[i]?.exerciseId)
  );
}

/**
 * Applies the switched-on changes to a saved workout, by slot id. Only changes that are both
 * offered and accepted are applied. Order of application: removals, swaps (a swap into an
 * exercise that sits in another slot is skipped, so a workout never lists an exercise twice), the
 * accepted session order, then additions after their anchor. Set values are never read or
 * written. Returns the same object when nothing changed, otherwise a copy with `updatedAt` moved
 * forward (at least one past the old value, so two quick writes never share a stamp).
 */
export function applyTemplateChanges(
  template: Template,
  offered: readonly Change[],
  acceptedKeys: ReadonlySet<string>,
  mintId: () => string,
  now: number,
): Template {
  const accepted = offered.filter((change) => acceptedKeys.has(change.key));
  if (accepted.length === 0) return template;

  let slots: TemplateSlot[] = [...template.slots];

  // 1. Removals.
  const removed = new Set<string>();
  for (const change of accepted) {
    if (change.kind === 'removed') removed.add(change.slotId);
  }
  if (removed.size > 0) slots = slots.filter((slot) => !removed.has(slot.slotId));

  // 2. Swaps.
  for (const change of accepted) {
    if (change.kind !== 'swapped') continue;
    const index = slots.findIndex((slot) => slot.slotId === change.slotId);
    if (index < 0) continue;
    if (slots.some((slot) => slot.exerciseId === change.to)) continue;
    slots[index] = { slotId: change.slotId, exerciseId: change.to };
  }

  // 3. Order. Slots the session no longer has but the workout keeps stay after their nearest
  // preceding slot that is in the session order, or first.
  const reorder = accepted.find((change) => change.kind === 'reordered');
  if (reorder) {
    const bySlot = new Map(slots.map((slot) => [slot.slotId, slot]));
    const ordered = reorder.order.filter((slotId) => bySlot.has(slotId));
    const inOrder = new Set(ordered);
    const leading: TemplateSlot[] = [];
    const followers = new Map<string, TemplateSlot[]>();
    let anchor: string | null = null;
    for (const slot of slots) {
      if (inOrder.has(slot.slotId)) {
        anchor = slot.slotId;
      } else if (anchor === null) {
        leading.push(slot);
      } else {
        const list = followers.get(anchor) ?? [];
        list.push(slot);
        followers.set(anchor, list);
      }
    }
    const next = [...leading];
    for (const slotId of ordered) {
      const slot = bySlot.get(slotId);
      if (slot) next.push(slot);
      next.push(...(followers.get(slotId) ?? []));
    }
    slots = next;
  }

  // 4. Additions, in session order.
  const minted = new Map<string, string | null>();
  for (const change of accepted) {
    if (change.kind !== 'added') continue;
    if (slots.some((slot) => slot.exerciseId === change.exerciseId)) continue;
    const created: TemplateSlot = { slotId: mintId(), exerciseId: change.exerciseId };
    let at: number;
    if (change.after === null) {
      at = 0;
    } else {
      const anchorIndex = slots.findIndex((slot) => slot.slotId === change.after);
      at = anchorIndex < 0 ? slots.length : anchorIndex + 1;
    }
    // Earlier additions with the same anchor stay before this one.
    while (at < slots.length) {
      const next = slots[at];
      if (next && minted.has(next.slotId) && minted.get(next.slotId) === change.after) at += 1;
      else break;
    }
    slots.splice(at, 0, created);
    minted.set(created.slotId, change.after);
  }

  if (sameSlots(slots, template.slots)) return template;
  return { ...template, slots, updatedAt: Math.max(now, template.updatedAt + 1) };
}

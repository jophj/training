import type { Template, TemplateSlot } from '../../db/schema';
import type { Change } from './diff';

function sameSlots(a: readonly TemplateSlot[], b: readonly TemplateSlot[]): boolean {
  return (
    a.length === b.length &&
    a.every((slot, i) => slot.slotId === b[i]?.slotId && slot.exerciseId === b[i]?.exerciseId)
  );
}

export type TemplateResolution = {
  /** The same object when nothing changed. */
  template: Template;
  /** The keys of the accepted changes that were actually applied, in application order. */
  applied: string[];
};

/**
 * The accepted swaps that can all hold at once. Swaps are resolved against the final slot set (the
 * workout after every removal and every kept swap), so exchanging two exercises between two slots
 * works. A swap whose target would still sit in another slot in that end state is dropped, so a
 * workout never lists an exercise twice. Among swaps that clash with each other the first one in
 * offered order wins.
 */
function resolveSwaps(
  slots: readonly TemplateSlot[],
  swaps: readonly Extract<Change, { kind: 'swapped' }>[],
): Extract<Change, { kind: 'swapped' }>[] {
  let kept = swaps.filter((change) => slots.some((slot) => slot.slotId === change.slotId));
  for (;;) {
    const finalBySlot = new Map(slots.map((slot) => [slot.slotId, slot.exerciseId]));
    for (const change of kept) finalBySlot.set(change.slotId, change.to);
    // Last first, so the earlier of two clashing swaps survives.
    const clash = [...kept].reverse().find((change) => {
      for (const [slotId, exerciseId] of finalBySlot) {
        if (slotId !== change.slotId && exerciseId === change.to) return true;
      }
      return false;
    });
    if (!clash) return kept;
    kept = kept.filter((change) => change !== clash);
  }
}

/**
 * Applies the switched-on changes to a saved workout, by slot id, and reports which of them took
 * effect. Only changes that are both offered and accepted are applied. Order of application:
 * removals, swaps (resolved against the final slot set, see `resolveSwaps`), the accepted session
 * order, then additions after their anchor. Set values are never read or written. The template is
 * the same object when nothing changed, otherwise a copy with `updatedAt` moved forward (at least
 * one past the old value, so two quick writes never share a stamp).
 */
export function resolveTemplateChanges(
  template: Template,
  offered: readonly Change[],
  acceptedKeys: ReadonlySet<string>,
  mintId: () => string,
  now: number,
): TemplateResolution {
  const unchanged: TemplateResolution = { template, applied: [] };
  const accepted = offered.filter((change) => acceptedKeys.has(change.key));
  if (accepted.length === 0) return unchanged;

  const applied: string[] = [];
  let slots: TemplateSlot[] = [...template.slots];

  // 1. Removals.
  const removed = new Set<string>();
  for (const change of accepted) {
    if (change.kind !== 'removed') continue;
    if (!slots.some((slot) => slot.slotId === change.slotId)) continue;
    removed.add(change.slotId);
    applied.push(change.key);
  }
  if (removed.size > 0) slots = slots.filter((slot) => !removed.has(slot.slotId));

  // 2. Swaps.
  const swaps = accepted.filter(
    (change): change is Extract<Change, { kind: 'swapped' }> => change.kind === 'swapped',
  );
  for (const change of resolveSwaps(slots, swaps)) {
    const index = slots.findIndex((slot) => slot.slotId === change.slotId);
    slots[index] = { slotId: change.slotId, exerciseId: change.to };
    applied.push(change.key);
  }

  // 3. Order. Slots the session no longer has but the workout keeps stay after their nearest
  // preceding slot that is in the session order, or first.
  const reorder = accepted.find((change) => change.kind === 'reordered');
  if (reorder) {
    const before = slots.map((slot) => slot.slotId);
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
    if (slots.some((slot, index) => slot.slotId !== before[index])) applied.push(reorder.key);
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
    applied.push(change.key);
  }

  if (sameSlots(slots, template.slots)) return unchanged;
  return {
    template: { ...template, slots, updatedAt: Math.max(now, template.updatedAt + 1) },
    applied,
  };
}

/** `resolveTemplateChanges` without the report: the workout as it would be saved. */
export function applyTemplateChanges(
  template: Template,
  offered: readonly Change[],
  acceptedKeys: ReadonlySet<string>,
  mintId: () => string,
  now: number,
): Template {
  return resolveTemplateChanges(template, offered, acceptedKeys, mintId, now).template;
}

/** The accepted keys that would actually be applied: what the Finish sheet's count must show. */
export function appliedChangeKeys(
  template: Template,
  offered: readonly Change[],
  acceptedKeys: ReadonlySet<string>,
): string[] {
  return resolveTemplateChanges(template, offered, acceptedKeys, () => 'preview', 0).applied;
}

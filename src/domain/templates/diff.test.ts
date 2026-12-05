import { describe, expect, it } from 'vitest';
import type { TemplateSlot } from '../../db/schema';
import { type DiffCard, diffTemplate, offeredChanges } from './diff';

function S(...pairs: [string, string][]): TemplateSlot[] {
  return pairs.map(([slotId, exerciseId]) => ({ slotId, exerciseId }));
}

/** [slotId or null, exerciseId, hasSets] in session order. */
function cards(...rows: [string | null, string, boolean?][]): DiffCard[] {
  return rows.map(([slotId, exerciseId, hasSets = true], order) => ({
    id: `c${order}`,
    slotId,
    exerciseId,
    order,
    hasSets,
  }));
}

const BASE = S(['s1', 'A'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']);
const keys = (changes: readonly { key: string }[]) => changes.map((change) => change.key);

describe('diffTemplate', () => {
  it('returns nothing when the session matches the workout', () => {
    expect(diffTemplate(BASE, cards(['s1', 'A'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']))).toEqual(
      [],
    );
  });

  it('treats a zero-set card left in place as unchanged', () => {
    expect(
      diffTemplate(BASE, cards(['s1', 'A'], ['s2', 'B', false], ['s3', 'C'], ['s4', 'D'])),
    ).toEqual([]);
  });

  it('offers a removal alone without an order change', () => {
    const changes = diffTemplate(BASE, cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']));
    expect(keys(changes)).toEqual(['removed:s2']);
    expect(changes[0]).toMatchObject({ kind: 'removed', slotId: 's2', exerciseId: 'B' });
  });

  it('treats remove and add again at the same position as unchanged', () => {
    expect(diffTemplate(BASE, cards(['s1', 'A'], [null, 'B'], ['s3', 'C'], ['s4', 'D']))).toEqual(
      [],
    );
  });

  it('treats remove and add again at the end as an order change only', () => {
    const changes = diffTemplate(BASE, cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D'], [null, 'B']));
    expect(keys(changes)).toEqual(['reordered']);
    expect(changes[0]).toMatchObject({ kind: 'reordered', order: ['s1', 's3', 's4', 's2'] });
  });

  it('offers a swap', () => {
    const changes = diffTemplate(BASE, cards(['s1', 'A'], ['s2', 'X'], ['s3', 'C'], ['s4', 'D']));
    expect(keys(changes)).toEqual(['swapped:s2']);
    expect(changes[0]).toMatchObject({ kind: 'swapped', slotId: 's2', from: 'B', to: 'X' });
  });

  it('offers nothing for a swap back to the original exercise', () => {
    // The card carries its slot and the original exercise again.
    expect(diffTemplate(BASE, cards(['s1', 'A'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']))).toEqual(
      [],
    );
  });

  it('offers an addition with sets, anchored after the nearest preceding saved slot', () => {
    const changes = diffTemplate(
      BASE,
      cards(['s1', 'A'], ['s2', 'B'], [null, 'N'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(keys(changes)).toEqual(['added:N']);
    expect(changes[0]).toMatchObject({ kind: 'added', exerciseId: 'N', after: 's2' });
  });

  it('does not offer an addition without sets', () => {
    expect(
      diffTemplate(
        BASE,
        cards(['s1', 'A'], ['s2', 'B'], [null, 'N', false], ['s3', 'C'], ['s4', 'D']),
      ),
    ).toEqual([]);
  });

  it('anchors an addition at the very start to null', () => {
    const changes = diffTemplate(
      BASE,
      cards([null, 'N'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(changes[0]).toMatchObject({ kind: 'added', after: null });
  });

  it('counts a card whose slot is unknown to the base as an addition', () => {
    const changes = diffTemplate(
      BASE,
      cards(['s1', 'A'], ['s2', 'B'], ['ghost', 'N'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(keys(changes)).toEqual(['added:N']);
  });

  it('offers a pure reorder as one change with the session order', () => {
    const changes = diffTemplate(BASE, cards(['s4', 'D'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C']));
    expect(keys(changes)).toEqual(['reordered']);
    expect(changes[0]).toMatchObject({ order: ['s4', 's1', 's2', 's3'] });
  });

  it('lists removals, swaps, additions and the order change in that order', () => {
    const changes = diffTemplate(BASE, cards(['s4', 'D'], ['s1', 'X'], [null, 'N'], ['s2', 'B']));
    expect(keys(changes)).toEqual(['removed:s3', 'swapped:s1', 'added:N', 'reordered']);
  });

  it('sorts cards by order and then id before comparing', () => {
    const shuffled: DiffCard[] = [
      { id: 'b', slotId: 's2', exerciseId: 'B', order: 1, hasSets: true },
      { id: 'a', slotId: 's1', exerciseId: 'A', order: 0, hasSets: true },
      { id: 'd', slotId: 's4', exerciseId: 'D', order: 3, hasSets: true },
      { id: 'c', slotId: 's3', exerciseId: 'C', order: 2, hasSets: true },
    ];
    expect(diffTemplate(BASE, shuffled)).toEqual([]);
  });
});

describe('offeredChanges', () => {
  it('drops removals and swaps whose slot is gone from the edited workout', () => {
    const current = { slots: S(['s1', 'A'], ['s3', 'C'], ['s4', 'D']) };
    const changes = offeredChanges(current, BASE, cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']));
    expect(changes).toEqual([]);
    const swapped = offeredChanges(
      current,
      BASE,
      cards(['s1', 'A'], ['s2', 'X'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(swapped).toEqual([]);
  });

  it('keeps a removal whose slot still exists', () => {
    const changes = offeredChanges(
      { slots: BASE },
      BASE,
      cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(keys(changes)).toEqual(['removed:s2']);
  });

  it('drops an addition the workout already contains', () => {
    const current = {
      slots: S(...BASE.map((s): [string, string] => [s.slotId, s.exerciseId]), ['s9', 'N']),
    };
    const changes = offeredChanges(
      current,
      BASE,
      cards(['s1', 'A'], ['s2', 'B'], [null, 'N'], ['s3', 'C'], ['s4', 'D']),
    );
    expect(changes).toEqual([]);
  });

  it('drops a reorder the workout already follows', () => {
    const current = { slots: S(['s4', 'D'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C']) };
    const changes = offeredChanges(
      current,
      BASE,
      cards(['s4', 'D'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C']),
    );
    expect(changes).toEqual([]);
  });

  it('keeps a reorder that still differs and limits it to slots the workout has', () => {
    const current = { slots: S(['s1', 'A'], ['s3', 'C'], ['s4', 'D']) };
    const changes = offeredChanges(
      current,
      BASE,
      cards(['s4', 'D'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C']),
    );
    expect(changes).toEqual([{ kind: 'reordered', key: 'reordered', order: ['s4', 's1', 's3'] }]);
  });
});

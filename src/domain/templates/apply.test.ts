import { describe, expect, it } from 'vitest';
import type { Template, TemplateSlot } from '../../db/schema';
import { appliedChangeKeys, applyTemplateChanges, resolveTemplateChanges } from './apply';
import { type DiffCard, offeredChanges } from './diff';

function S(...pairs: [string, string][]): TemplateSlot[] {
  return pairs.map(([slotId, exerciseId]) => ({ slotId, exerciseId }));
}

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

function template(slots: TemplateSlot[] = BASE, updatedAt = 5_000): Template {
  return {
    id: 'tpl',
    name: 'Push',
    label: 'Push',
    labelKey: 'push',
    slots,
    createdAt: 1_000,
    updatedAt,
  };
}

function counter() {
  let n = 0;
  return () => {
    n += 1;
    return `new${n}`;
  };
}

const NOW = 9_000;

/** Offers against `tpl`, accepts `accept`, applies. */
function run(sessionCards: DiffCard[], accept: string[], tpl: Template = template()) {
  const offered = offeredChanges(tpl, BASE, sessionCards);
  const next = applyTemplateChanges(tpl, offered, new Set(accept), counter(), NOW);
  return { next, tpl, offered };
}

const shape = (t: Template) => t.slots.map((slot) => `${slot.slotId}:${slot.exerciseId}`);

describe('applyTemplateChanges', () => {
  it('returns the same object and keeps updatedAt when nothing is accepted', () => {
    const { next, tpl } = run(cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']), []);
    expect(next).toBe(tpl);
    expect(next.updatedAt).toBe(5_000);
  });

  it('applies only the accepted removal', () => {
    const { next } = run(cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']), ['removed:s2']);
    expect(shape(next)).toEqual(['s1:A', 's3:C', 's4:D']);
    expect(next.updatedAt).toBe(NOW);
  });

  it('applies only the swap when only the swap is accepted', () => {
    const { next } = run(cards(['s1', 'A'], ['s2', 'X'], ['s3', 'C'], ['s4', 'D'], [null, 'N']), [
      'swapped:s2',
    ]);
    expect(shape(next)).toEqual(['s1:A', 's2:X', 's3:C', 's4:D']);
  });

  it('applies only the addition after its anchor, with a minted slot id', () => {
    const { next } = run(cards(['s1', 'A'], ['s2', 'B'], [null, 'N'], ['s3', 'C'], ['s4', 'D']), [
      'added:N',
    ]);
    expect(shape(next)).toEqual(['s1:A', 's2:B', 'new1:N', 's3:C', 's4:D']);
  });

  it('moves updatedAt to old + 1 when now equals the old value', () => {
    const tpl = template(BASE, NOW);
    const offered = offeredChanges(tpl, BASE, cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']));
    const next = applyTemplateChanges(tpl, offered, new Set(['removed:s2']), counter(), NOW);
    expect(next.updatedAt).toBe(NOW + 1);
  });

  it('moves updatedAt to old + 1 when now is earlier than the old value', () => {
    const tpl = template(BASE, NOW + 500);
    const offered = offeredChanges(tpl, BASE, cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']));
    const next = applyTemplateChanges(tpl, offered, new Set(['removed:s2']), counter(), NOW);
    expect(next.updatedAt).toBe(NOW + 501);
  });

  it('skips a swap into an exercise kept in another slot', () => {
    // s1 swapped A to B while s2 (B) stays in the workout because its removal is not accepted.
    const sessionCards = cards(['s1', 'B'], ['s3', 'C'], ['s4', 'D']);
    const { next, tpl, offered } = run(sessionCards, ['swapped:s1']);
    expect(offered.map((change) => change.key)).toContain('swapped:s1');
    expect(next).toBe(tpl);
  });

  it('applies the swap into an exercise whose old slot is removed too', () => {
    const { next } = run(cards(['s1', 'B'], ['s3', 'C'], ['s4', 'D']), [
      'removed:s2',
      'swapped:s1',
    ]);
    expect(shape(next)).toEqual(['s1:B', 's3:C', 's4:D']);
  });

  it('keeps an unaccepted removal after its nearest preceding slot when the order is accepted', () => {
    const { next } = run(cards(['s4', 'D'], ['s1', 'A'], ['s3', 'C']), ['reordered']);
    expect(shape(next)).toEqual(['s4:D', 's1:A', 's2:B', 's3:C']);
  });

  it('puts a template-only slot first when nothing saved precedes it', () => {
    // The session dropped s1 (unaccepted) and reversed the rest.
    const { next } = run(cards(['s4', 'D'], ['s3', 'C'], ['s2', 'B']), ['reordered']);
    expect(shape(next)).toEqual(['s1:A', 's4:D', 's3:C', 's2:B']);
  });

  it('applies the order together with the removal and the addition', () => {
    const { next } = run(cards(['s4', 'D'], ['s1', 'A'], [null, 'N'], ['s3', 'C']), [
      'removed:s2',
      'reordered',
      'added:N',
    ]);
    expect(shape(next)).toEqual(['s4:D', 's1:A', 'new1:N', 's3:C']);
  });

  it('keeps two additions with the same anchor in session order', () => {
    const { next } = run(
      cards(['s1', 'A'], [null, 'N1'], [null, 'N2'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']),
      ['added:N1', 'added:N2'],
    );
    expect(shape(next)).toEqual(['s1:A', 'new1:N1', 'new2:N2', 's2:B', 's3:C', 's4:D']);
  });

  it('puts an addition with no anchor first', () => {
    const { next } = run(cards([null, 'N'], ['s1', 'A'], ['s2', 'B'], ['s3', 'C'], ['s4', 'D']), [
      'added:N',
    ]);
    expect(shape(next)[0]).toBe('new1:N');
  });

  it('appends an addition whose anchor is gone from the edited workout', () => {
    const edited = template(S(['s1', 'A'], ['s3', 'C'], ['s4', 'D']));
    const offered = offeredChanges(
      edited,
      BASE,
      cards(['s1', 'A'], ['s2', 'B'], [null, 'N'], ['s3', 'C'], ['s4', 'D']),
    );
    const next = applyTemplateChanges(edited, offered, new Set(['added:N']), counter(), NOW);
    expect(shape(next)).toEqual(['s1:A', 's3:C', 's4:D', 'new1:N']);
  });

  it('skips an addition whose exercise is already present', () => {
    // Built by hand: offered carries an addition the workout already holds.
    const tpl = template();
    const next = applyTemplateChanges(
      tpl,
      [{ kind: 'added', key: 'added:B', exerciseId: 'B', after: 's1' }],
      new Set(['added:B']),
      counter(),
      NOW,
    );
    expect(next).toBe(tpl);
  });

  it('ignores an accepted key that is not offered', () => {
    const { next, tpl } = run(cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']), [
      'removed:s3',
      'swapped:s9',
      'bogus',
    ]);
    expect(next).toBe(tpl);
  });

  it('does not touch the name, label, id or creation time', () => {
    const { next, tpl } = run(cards(['s1', 'A'], ['s3', 'C'], ['s4', 'D']), ['removed:s2']);
    expect(next).toMatchObject({
      id: tpl.id,
      name: tpl.name,
      label: tpl.label,
      labelKey: tpl.labelKey,
      createdAt: tpl.createdAt,
    });
    expect(tpl.slots).toEqual(BASE);
  });

  describe('swaps resolved against the final slot set (WR-01)', () => {
    // s1 holds B and s2 holds A in the session: the two exercises traded places.
    const EXCHANGE = cards(['s1', 'B'], ['s2', 'A'], ['s3', 'C'], ['s4', 'D']);

    it('applies an exchange of two exercises between two slots', () => {
      const { next, offered } = run(EXCHANGE, ['swapped:s1', 'swapped:s2']);
      expect(offered.map((change) => change.key)).toEqual(['swapped:s1', 'swapped:s2']);
      expect(shape(next)).toEqual(['s1:B', 's2:A', 's3:C', 's4:D']);
    });

    it('reports both swaps of an exchange as applied', () => {
      const tpl = template();
      const offered = offeredChanges(tpl, BASE, EXCHANGE);
      const keys = new Set(['swapped:s1', 'swapped:s2']);
      expect(resolveTemplateChanges(tpl, offered, keys, counter(), NOW).applied).toEqual([
        'swapped:s1',
        'swapped:s2',
      ]);
      expect(appliedChangeKeys(tpl, offered, keys)).toEqual(['swapped:s1', 'swapped:s2']);
    });

    it('applies neither half of an exchange alone, and reports nothing applied', () => {
      const tpl = template();
      const offered = offeredChanges(tpl, BASE, EXCHANGE);
      const only = new Set(['swapped:s1']);
      const resolved = resolveTemplateChanges(tpl, offered, only, counter(), NOW);
      expect(resolved.template).toBe(tpl);
      expect(resolved.applied).toEqual([]);
      expect(appliedChangeKeys(tpl, offered, only)).toEqual([]);
    });

    it('keeps the first of two swaps that clash on the same target', () => {
      const tpl = template();
      const offered = [
        { kind: 'swapped', key: 'swapped:s1', slotId: 's1', from: 'A', to: 'X' },
        { kind: 'swapped', key: 'swapped:s2', slotId: 's2', from: 'B', to: 'X' },
      ] as const;
      const resolved = resolveTemplateChanges(
        tpl,
        offered,
        new Set(['swapped:s1', 'swapped:s2']),
        counter(),
        NOW,
      );
      expect(shape(resolved.template)).toEqual(['s1:X', 's2:B', 's3:C', 's4:D']);
      expect(resolved.applied).toEqual(['swapped:s1']);
    });

    it('does not offer a swap into an exercise added to the workout after the session started', () => {
      // The workout gained X in a new slot; the session swapped B to X.
      const edited = template(
        S(...BASE.map((slot): [string, string] => [slot.slotId, slot.exerciseId]), ['s9', 'X']),
      );
      const offered = offeredChanges(
        edited,
        BASE,
        cards(['s1', 'A'], ['s2', 'X'], ['s3', 'C'], ['s4', 'D']),
      );
      expect(offered.map((change) => change.key)).not.toContain('swapped:s2');
    });

    it('reports every applied kind and leaves out a skipped addition', () => {
      const tpl = template();
      const offered = offeredChanges(
        tpl,
        BASE,
        cards(['s3', 'C'], ['s1', 'X'], [null, 'N'], ['s4', 'D']),
      );
      const keys = new Set(offered.map((change) => change.key));
      const resolved = resolveTemplateChanges(tpl, offered, keys, counter(), NOW);
      expect(resolved.applied).toEqual(
        expect.arrayContaining(['removed:s2', 'swapped:s1', 'reordered', 'added:N']),
      );
      expect(resolved.applied).toHaveLength(offered.length);
    });
  });
});

import { describe, expect, it } from 'vitest';
import type { SetEntry } from '../../db/schema';
import { buildGridRows } from './gridRows';

function entry(index: number, kind: SetEntry['kind'] = 'normal'): SetEntry {
  return {
    id: `s${index}-${kind}`,
    sessionId: 'x',
    sessionExerciseId: 'x-se0',
    exerciseId: 'e',
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind,
    loggedAt: index,
  };
}

function sets(n: number): SetEntry[] {
  return Array.from({ length: n }, (_, i) => entry(i));
}

describe('buildGridRows', () => {
  it('lists logged rows, then the next row, then pending rows (2 current, 4 last)', () => {
    const rows = buildGridRows(sets(2), sets(4));
    expect(rows.map((r) => r.state)).toEqual(['logged', 'logged', 'next', 'pending']);
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3, 4]);
    expect(rows[2]?.current).toBeNull();
    expect(rows[2]?.last?.index).toBe(2);
  });

  it('makes row 1 next when nothing is logged (0 current, 3 last)', () => {
    const rows = buildGridRows([], sets(3));
    expect(rows.map((r) => r.state)).toEqual(['next', 'pending', 'pending']);
  });

  it('has an empty last on rows beyond last time and no next row (5 current, 4 last)', () => {
    const rows = buildGridRows(sets(5), sets(4));
    expect(rows.map((r) => r.state)).toEqual(['logged', 'logged', 'logged', 'logged', 'logged']);
    expect(rows[4]?.last).toBeNull();
    expect(rows[3]?.last).not.toBeNull();
  });

  it('has no rows with no sets on either side', () => {
    expect(buildGridRows([], [])).toEqual([]);
  });

  it('aligns by sorted order whatever the input order', () => {
    const rows = buildGridRows([entry(5), entry(3)], [entry(9), entry(1)]);
    expect(rows[0]?.current?.index).toBe(3);
    expect(rows[1]?.current?.index).toBe(5);
    expect(rows[0]?.last?.index).toBe(1);
    expect(rows[1]?.last?.index).toBe(9);
  });

  it('keeps last time warm-ups in the alignment', () => {
    const rows = buildGridRows([], [entry(0, 'warmup'), entry(1)]);
    expect(rows[0]?.last?.kind).toBe('warmup');
    expect(rows).toHaveLength(2);
  });
});

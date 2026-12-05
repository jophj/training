import { describe, expect, it } from 'vitest';
import type { SetEntry, SetKind } from '../../db/schema';
import { nextSetIndex, stickyKind } from './sets';

function entry(index: number, kind: SetKind = 'normal'): SetEntry {
  return {
    id: `s${index}`,
    sessionId: 's',
    sessionExerciseId: 'c',
    exerciseId: 'e',
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind,
    loggedAt: 1000 + index,
  };
}

describe('nextSetIndex', () => {
  it('is 0 when no set is logged', () => {
    expect(nextSetIndex([])).toBe(0);
  });

  it('is one past the highest index', () => {
    expect(nextSetIndex([entry(0), entry(1), entry(2)])).toBe(3);
  });

  it('does not depend on the order of the sets', () => {
    expect(nextSetIndex([entry(2), entry(0), entry(1)])).toBe(3);
  });
});

describe('stickyKind', () => {
  it('is normal for the first set', () => {
    expect(stickyKind([])).toBe('normal');
  });

  it('is the kind of the previous set, so the set after a warm-up is a warm-up', () => {
    expect(stickyKind([entry(0, 'warmup')])).toBe('warmup');
  });

  it('is decided by the highest-index set, not by the first or the last in the list', () => {
    expect(stickyKind([entry(2, 'drop'), entry(0, 'warmup'), entry(1, 'normal')])).toBe('drop');
  });

  it('returns to normal after a normal set that follows a warm-up', () => {
    expect(stickyKind([entry(0, 'warmup'), entry(1, 'normal')])).toBe('normal');
  });
});

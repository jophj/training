import { describe, expect, it } from 'vitest';
import { BUNDLED_DATASET_VERSION, BUNDLED_EXERCISES, BUNDLED_SOURCE } from './bundled.generated';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from './types';

const SHAPE_KEYS = ['aliases', 'boost', 'category', 'equipment', 'id', 'name', 'primaryMuscle'];

describe('bundled exercise catalogue', () => {
  it('holds exactly 739 rows', () => {
    expect(BUNDLED_EXERCISES).toHaveLength(739);
  });

  it('has unique ids, sorted ascending', () => {
    const ids = BUNDLED_EXERCISES.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('uses only known equipment values, or null', () => {
    const allowed: readonly (string | null)[] = [...EQUIPMENT_VALUES, null];
    const unknown = BUNDLED_EXERCISES.filter((row) => !allowed.includes(row.equipment));
    expect(unknown.map((row) => row.id)).toEqual([]);
  });

  it('gives every row a known primary muscle', () => {
    const allowed: readonly string[] = MUSCLE_VALUES;
    const unknown = BUNDLED_EXERCISES.filter((row) => !allowed.includes(row.primaryMuscle));
    expect(unknown.map((row) => row.id)).toEqual([]);
  });

  it('records the pinned upstream commit, checksum and dataset version', () => {
    expect(BUNDLED_SOURCE.commit).toBe('f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5');
    expect(BUNDLED_SOURCE.sha256).toBe(
      '5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf',
    );
    expect(BUNDLED_DATASET_VERSION).toBe(1);
  });

  it('carries no key outside the BundledExercise shape', () => {
    const offenders = BUNDLED_EXERCISES.filter(
      (row) => Object.keys(row).sort().join(',') !== SHAPE_KEYS.join(','),
    );
    expect(offenders.map((row) => row.id)).toEqual([]);
  });
});

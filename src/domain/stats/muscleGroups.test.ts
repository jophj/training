import { describe, expect, it } from 'vitest';
import { MUSCLE_VALUES } from '../exercises/types';
import { GROUP_ORDER, groupOf, MUSCLE_GROUP, type MuscleGroup } from './muscleGroups';

// The 17 dataset muscles and their display group, as 05-CONTEXT lists them (D-07).
const TABLE: [string, MuscleGroup][] = [
  ['chest', 'chest'],
  ['lats', 'back'],
  ['middle back', 'back'],
  ['lower back', 'back'],
  ['traps', 'back'],
  ['shoulders', 'shoulders'],
  ['neck', 'shoulders'],
  ['biceps', 'biceps'],
  ['forearms', 'biceps'],
  ['triceps', 'triceps'],
  ['quadriceps', 'quads'],
  ['adductors', 'quads'],
  ['hamstrings', 'hamstrings'],
  ['glutes', 'glutes'],
  ['abductors', 'glutes'],
  ['calves', 'calves'],
  ['abdominals', 'core'],
];

describe('groupOf', () => {
  it.each(TABLE)('maps %s to %s', (muscle, group) => {
    expect(groupOf(muscle)).toBe(group);
  });

  it('covers exactly the 17 dataset muscles', () => {
    expect(TABLE).toHaveLength(17);
    expect([...MUSCLE_VALUES].sort()).toEqual(TABLE.map(([muscle]) => muscle).sort());
    expect(Object.keys(MUSCLE_GROUP).sort()).toEqual([...MUSCLE_VALUES].sort());
  });

  it.each([
    ['a wrong-case value', 'Chest'],
    ['an empty string', ''],
    ['null', null],
    ['a number', 42],
    ['undefined', undefined],
    ['an inherited member name', 'constructor'],
    ['the prototype key', '__proto__'],
    ['toString', 'toString'],
  ])('maps %s to other', (_name, value) => {
    expect(groupOf(value)).toBe('other');
  });
});

describe('GROUP_ORDER', () => {
  it('lists the ten display groups in the fixed order and never other', () => {
    expect(GROUP_ORDER).toEqual([
      'chest',
      'back',
      'shoulders',
      'biceps',
      'triceps',
      'quads',
      'hamstrings',
      'glutes',
      'calves',
      'core',
    ]);
    expect(GROUP_ORDER as readonly string[]).not.toContain('other');
  });

  it('contains every group a muscle can map to', () => {
    expect(new Set(Object.values(MUSCLE_GROUP))).toEqual(new Set(GROUP_ORDER));
  });
});

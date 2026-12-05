import { describe, expect, it } from 'vitest';
import { DEFAULT_KG_BY_EQUIPMENT, defaultLoad } from './defaults';
import { EQUIPMENT_VALUES } from './types';

describe('DEFAULT_KG_BY_EQUIPMENT', () => {
  it.each(EQUIPMENT_VALUES)('has a row for the dataset equipment value %s', (equipment) => {
    expect(typeof DEFAULT_KG_BY_EQUIPMENT[equipment]).toBe('number');
  });
});

describe('defaultLoad', () => {
  it.each([
    ['barbell', 20],
    ['cable', 20],
    ['machine', 20],
    ['e-z curl bar', 20],
    ['dumbbell', 10],
    ['kettlebells', 10],
    ['medicine ball', 5],
    ['bands', 0],
    ['exercise ball', 0],
    ['other', 0],
    ['body only', 0],
  ] as const)('gives %s a default of %s kg', (equipment, kg) => {
    expect(defaultLoad({ equipment, loadType: 'external' }).weightCentikg).toBe(kg * 100);
  });

  it('gives no equipment 0 kg', () => {
    expect(defaultLoad({ equipment: null, loadType: 'external' }).weightCentikg).toBe(0);
  });

  it('gives an equipment value outside the table 0 kg', () => {
    expect(defaultLoad({ equipment: 'sandbag', loadType: 'external' }).weightCentikg).toBe(0);
  });

  it.each(['barbell', 'dumbbell', 'cable', null])(
    'adds no load to a bodyweight exercise on %s',
    (equipment) => {
      expect(defaultLoad({ equipment, loadType: 'bodyweight' }).weightCentikg).toBe(0);
    },
  );

  it.each(['barbell', 'dumbbell', 'bands', null])(
    'always gives 8 reps and 2 reps in reserve on %s',
    (equipment) => {
      const load = defaultLoad({ equipment, loadType: 'external' });
      expect(load.reps).toBe(8);
      expect(load.rirHalves).toBe(4);
    },
  );
});

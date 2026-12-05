import { describe, expect, it } from 'vitest';
import {
  formatKg,
  formatRir,
  KG_ITEMS,
  KG_STEP_CENTI,
  kgIndex,
  REPS_ITEMS,
  RIR_ITEMS,
  repsIndex,
  rirIndex,
} from './units';

describe('wheel grids', () => {
  it('has 2001 kg items (0 to 500 in 0.25 steps), 50 reps items and 11 RIR items', () => {
    expect(KG_STEP_CENTI).toBe(25);
    expect(KG_ITEMS).toBe(2001);
    expect((KG_ITEMS - 1) * KG_STEP_CENTI).toBe(50000);
    expect(REPS_ITEMS).toBe(50);
    expect(RIR_ITEMS).toBe(11);
  });
});

describe('kgIndex', () => {
  it('snaps an off-grid 81.13 kg to the 81.25 kg item', () => {
    expect(kgIndex(8113)).toBe(325);
    expect(kgIndex(8112)).toBe(324);
  });

  it('keeps on-grid weights exactly', () => {
    expect(kgIndex(0)).toBe(0);
    expect(kgIndex(8225)).toBe(329);
    expect(kgIndex(8250)).toBe(330);
    expect(kgIndex(50000)).toBe(2000);
  });

  it('clamps above 500 kg and below 0 kg', () => {
    expect(kgIndex(60000)).toBe(2000);
    expect(kgIndex(-5)).toBe(0);
  });
});

describe('repsIndex', () => {
  it('maps reps 1 to index 0 and clamps to 1..50', () => {
    expect(repsIndex(1)).toBe(0);
    expect(repsIndex(8)).toBe(7);
    expect(repsIndex(0)).toBe(0);
    expect(repsIndex(99)).toBe(49);
  });
});

describe('rirIndex', () => {
  it('maps rir halves to the same index and clamps to 0..10', () => {
    expect(rirIndex(0)).toBe(0);
    expect(rirIndex(4)).toBe(4);
    expect(rirIndex(11)).toBe(10);
    expect(rirIndex(-1)).toBe(0);
  });
});

describe('formatKg', () => {
  it('shows at most two decimals and no trailing zero', () => {
    expect(formatKg(8225)).toBe('82.25');
    expect(formatKg(8250)).toBe('82.5');
    expect(formatKg(8275)).toBe('82.75');
    expect(formatKg(8000)).toBe('80');
    expect(formatKg(0)).toBe('0');
    expect(formatKg(25)).toBe('0.25');
    expect(formatKg(50000)).toBe('500');
    expect(formatKg(8113)).toBe('81.13');
    expect(formatKg(8230)).toBe('82.3');
  });
});

describe('formatRir', () => {
  it('shows rir halves as a value with at most one decimal', () => {
    expect(formatRir(1)).toBe('0.5');
    expect(formatRir(4)).toBe('2');
    expect(formatRir(0)).toBe('0');
    expect(formatRir(10)).toBe('5');
  });
});

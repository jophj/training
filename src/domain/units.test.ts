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
  it('has 201 kg items (0 to 500 in 2.5 steps), 50 reps items and 11 RIR items', () => {
    expect(KG_STEP_CENTI).toBe(250);
    expect(KG_ITEMS).toBe(201);
    expect((KG_ITEMS - 1) * KG_STEP_CENTI).toBe(50000);
    expect(REPS_ITEMS).toBe(50);
    expect(RIR_ITEMS).toBe(11);
  });
});

describe('kgIndex', () => {
  it('snaps 81.25 kg up to the 82.5 kg item (round half up)', () => {
    expect(kgIndex(8125)).toBe(33);
  });

  it('keeps on-grid weights exactly', () => {
    expect(kgIndex(0)).toBe(0);
    expect(kgIndex(8250)).toBe(33);
    expect(kgIndex(50000)).toBe(200);
  });

  it('clamps above 500 kg and below 0 kg', () => {
    expect(kgIndex(60000)).toBe(200);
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
  it('shows at most one decimal and no trailing zero', () => {
    expect(formatKg(8250)).toBe('82.5');
    expect(formatKg(8000)).toBe('80');
    expect(formatKg(0)).toBe('0');
    expect(formatKg(50000)).toBe('500');
    expect(formatKg(250)).toBe('2.5');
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

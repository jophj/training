import { describe, expect, it } from 'vitest';
import { indexAtX, nextSelection, weekBarsLayout } from './weekBarsLayout';

describe('weekBarsLayout', () => {
  it('scales three weeks against the largest and places the average line', () => {
    const layout = weekBarsLayout([1000, 2000, 1600], 1500);
    expect(layout.bars).toHaveLength(3);
    expect(layout.bars.map((bar) => bar.height)).toEqual([59, 118, 94.4]);
    expect(layout.bars[0]?.x).toBe(10);
    expect(layout.bars[0]?.width).toBe(80);
    expect(layout.averageY).toBe(30.5);
  });

  it('stands every bar on the baseline at y = 119 - height', () => {
    const layout = weekBarsLayout([1000, 2000, 1600], 1500);
    expect(layout.bars.map((bar) => bar.y)).toEqual([60, 1, 24.6]);
    expect(layout.viewWidth).toBe(300);
    expect(layout.viewHeight).toBe(120);
  });

  it('draws weeks without volume as 2px stubs and no average line without a mean', () => {
    const layout = weekBarsLayout([0, 0, 0], null);
    expect(layout.bars.every((bar) => bar.zero)).toBe(true);
    expect(layout.bars.map((bar) => bar.height)).toEqual([2, 2, 2]);
    expect(layout.bars.map((bar) => bar.y)).toEqual([117, 117, 117]);
    expect(layout.averageY).toBeNull();
  });

  it('marks only weeks without volume as zero', () => {
    const layout = weekBarsLayout([0, 800, 0], 400);
    expect(layout.bars.map((bar) => bar.zero)).toEqual([true, false, true]);
  });

  it('scales to the average when it is larger than every week so nothing clips', () => {
    const layout = weekBarsLayout([500], 2000);
    expect(layout.bars[0]?.height).toBe(29.5);
    expect(layout.averageY).toBe(1);
  });

  it('fits 52 weeks inside the 300 unit view', () => {
    const layout = weekBarsLayout(
      Array.from({ length: 52 }, (_, index) => 100 + index),
      120,
    );
    expect(layout.bars).toHaveLength(52);
    const last = layout.bars[51];
    expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual(300);
  });

  it('keeps equal-kg weeks as separate bars', () => {
    const layout = weekBarsLayout([700, 700], null);
    expect(layout.bars[0]?.x).not.toBe(layout.bars[1]?.x);
    expect(layout.bars[0]?.height).toBe(layout.bars[1]?.height);
  });

  it('returns no bars for no weeks', () => {
    const layout = weekBarsLayout([], null);
    expect(layout.bars).toEqual([]);
    expect(layout.averageY).toBeNull();
  });
});

describe('indexAtX', () => {
  it.each([
    { x: 0, expected: 0, note: 'left edge' },
    { x: 359.9, expected: 11, note: 'just inside the right edge' },
    { x: 360, expected: 11, note: 'right edge clamps to the last bar' },
    { x: -5, expected: 0, note: 'left of the layer clamps to the first bar' },
    { x: 400, expected: 11, note: 'right of the layer clamps to the last bar' },
    { x: 180, expected: 6, note: 'middle' },
    { x: 29.9, expected: 0, note: 'just before the shared edge' },
    { x: 30, expected: 1, note: 'the shared edge belongs to the right bar' },
  ])('maps x $x to bar $expected ($note)', ({ x, expected }) => {
    expect(indexAtX(x, 0, 360, 12)).toBe(expected);
  });

  it('measures from the layer left edge', () => {
    expect(indexAtX(115, 100, 360, 12)).toBe(0);
    expect(indexAtX(445, 100, 360, 12)).toBe(11);
  });

  it('reaches every one of 52 bars at 360px and never leaves the range', () => {
    const reached = new Set<number>();
    for (let x = -10; x <= 370; x += 0.5) reached.add(indexAtX(x, 0, 360, 52));
    expect(reached.size).toBe(52);
    expect(Math.min(...reached)).toBe(0);
    expect(Math.max(...reached)).toBe(51);
  });

  it('falls back to the first bar for an empty or zero-width layer', () => {
    expect(indexAtX(10, 0, 0, 12)).toBe(0);
    expect(indexAtX(10, 0, 360, 0)).toBe(0);
  });
});

describe('nextSelection', () => {
  it('selects the picked bar when nothing is selected', () => {
    expect(nextSelection(null, 3, false)).toBe(3);
  });

  it('clears the selection when the selected bar is tapped again without a drag', () => {
    expect(nextSelection(3, 3, false)).toBeNull();
  });

  it('keeps the selection when the press on the selected bar was a drag', () => {
    expect(nextSelection(3, 3, true)).toBe(3);
  });

  it('moves the selection to a different bar', () => {
    expect(nextSelection(3, 5, false)).toBe(5);
  });
});

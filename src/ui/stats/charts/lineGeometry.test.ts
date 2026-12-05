import { describe, expect, it } from 'vitest';
import { paddedDomain, trendLayout } from './lineGeometry';

describe('paddedDomain', () => {
  it('pads 10% of the span on each side', () => {
    expect(paddedDomain([1000, 1100])).toEqual({ min: 990, max: 1110 });
    expect(paddedDomain([1100, 1000, 1050])).toEqual({ min: 990, max: 1110 });
  });

  it('gives a flat line 10 either side (1 kg), never a zero span', () => {
    expect(paddedDomain([1000])).toEqual({ min: 990, max: 1010 });
    expect(paddedDomain([1000, 1000])).toEqual({ min: 990, max: 1010 });
  });
});

describe('trendLayout', () => {
  const y = { min: 990, max: 1110 };

  it('puts a single point in the middle', () => {
    const { path, dots } = trendLayout([{ x: 20_000, y: 1050 }], { min: 20_000, max: 20_000 }, y);
    expect(dots).toHaveLength(1);
    expect(dots[0]?.cx).toBe(150);
    expect(dots[0]?.latest).toBe(true);
    expect(path.startsWith('M 150 ')).toBe(true);
  });

  it('gives points on the same day the same x', () => {
    const { dots } = trendLayout(
      [
        { x: 20_000, y: 1000 },
        { x: 20_005, y: 1050 },
        { x: 20_005, y: 1100 },
      ],
      { min: 20_000, max: 20_005 },
      y,
    );
    expect(dots[1]?.cx).toBe(dots[2]?.cx);
    expect(dots[0]?.cx).toBe(0);
    expect(dots[2]?.cx).toBe(300);
  });

  it('maps the domain to 119 (minimum) and 1 (maximum) and draws a polyline', () => {
    const { path, dots } = trendLayout(
      [
        { x: 0, y: 990 },
        { x: 10, y: 1110 },
      ],
      { min: 0, max: 10 },
      y,
    );
    expect(dots.map((dot) => dot.cy)).toEqual([119, 1]);
    expect(path).toBe('M 0 119 L 300 1');
  });

  it('marks only the last of 27 dots as latest', () => {
    const points = Array.from({ length: 27 }, (_, day) => ({ x: day, y: 1000 + day }));
    const { dots } = trendLayout(points, { min: 0, max: 26 }, paddedDomain(points.map((p) => p.y)));
    expect(dots).toHaveLength(27);
    expect(dots.filter((dot) => dot.latest)).toHaveLength(1);
    expect(dots[26]?.latest).toBe(true);
  });
});

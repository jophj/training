import { describe, expect, it } from 'vitest';
import { paddedDomain, rirLayout, sparklineLayout, trendLayout } from './lineGeometry';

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

describe('sparklineLayout', () => {
  it('puts a single value as one dot at the centre', () => {
    const { path, dots } = sparklineLayout([5]);
    expect(dots).toEqual([{ cx: 36, cy: 14 }]);
    expect(path).toBe('M 36 14');
  });

  it('draws a flat line at y 14', () => {
    const { path, dots } = sparklineLayout([1, 1]);
    expect(path).toBe('M 2 14 L 70 14');
    expect(dots).toEqual([{ cx: 70, cy: 14 }]);
  });

  it("scales to the lift's own range: minimum at 26, maximum at 2", () => {
    const { path, dots } = sparklineLayout([1000, 1100]);
    expect(path).toBe('M 2 26 L 70 2');
    expect(dots).toEqual([{ cx: 70, cy: 2 }]);
  });

  it('spaces points evenly by index and dots only the last', () => {
    const { path, dots } = sparklineLayout([0, 5, 10]);
    expect(path).toBe('M 2 26 L 36 14 L 70 2');
    expect(dots).toHaveLength(1);
  });

  it('does not share an axis: two lifts with different magnitudes read alike', () => {
    expect(sparklineLayout([100, 200]).path).toBe(sparklineLayout([1000, 2000]).path);
  });
});

describe('rirLayout', () => {
  it('draws 3 RIR on the 1px top margin and flags values above it as clipped', () => {
    const { dots } = rirLayout(
      [
        { day: 10, tenths: 35 },
        { day: 20, tenths: 30 },
      ],
      10,
      20,
    );
    expect(dots[0]).toMatchObject({ cy: 1, clipped: true });
    expect(dots[1]).toMatchObject({ cy: 1, clipped: false });
  });

  it('puts 0 RIR at y 95 and 1.5 RIR at y 48', () => {
    const { dots } = rirLayout(
      [
        { day: 10, tenths: 0 },
        { day: 20, tenths: 15 },
      ],
      10,
      20,
    );
    expect(dots.map((dot) => dot.cy)).toEqual([95, 48]);
  });

  it('maps the first day to x 0 and today to x 300', () => {
    const { path, dots } = rirLayout(
      [
        { day: 10, tenths: 12 },
        { day: 15, tenths: 12 },
        { day: 20, tenths: 12 },
      ],
      10,
      20,
    );
    expect(dots.map((dot) => dot.cx)).toEqual([0, 150, 300]);
    expect(path).toBe('M 0 57.4 L 150 57.4 L 300 57.4');
  });

  it('gives sessions on the same day the same x', () => {
    const { dots } = rirLayout(
      [
        { day: 10, tenths: 5 },
        { day: 15, tenths: 5 },
        { day: 15, tenths: 25 },
      ],
      10,
      20,
    );
    expect(dots[1]?.cx).toBe(dots[2]?.cx);
  });

  it('keeps a single session on the first day at x 0 without dividing by zero', () => {
    const { dots } = rirLayout([{ day: 10, tenths: 12 }], 10, 10);
    expect(dots).toHaveLength(1);
    expect(dots[0]?.cx).toBe(0);
    expect(dots[0]?.latest).toBe(true);
  });

  it('marks only the last of 27 dots as latest', () => {
    const points = Array.from({ length: 27 }, (_, day) => ({ day, tenths: day }));
    const { dots } = rirLayout(points, 0, 26);
    expect(dots).toHaveLength(27);
    expect(dots.filter((dot) => dot.latest)).toHaveLength(1);
    expect(dots[26]?.latest).toBe(true);
  });
});

// Line chart geometry on a 300 x 120 viewBox (D-23). Pure: the component only draws what this
// returns. Values are integer tenths of kg for the e1RM trend.

export const TREND_WIDTH = 300;
export const TREND_HEIGHT = 120;

/** Dots are drawn on every point up to this many points, else only on the latest (D-23). */
export const TREND_DOT_LIMIT = 26;

export type Domain = { min: number; max: number };

/**
 * The y domain of a line: the data range padded by 10% of its span on each side, so the line never
 * touches the frame. A flat line (one value, or all equal) gets 10 either side (1 kg in tenths)
 * instead of a zero span.
 */
export function paddedDomain(values: readonly number[]): Domain {
  if (values.length === 0) return { min: -10, max: 10 };
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  if (span === 0) return { min: low - 10, max: high + 10 };
  const pad = span / 10;
  return { min: low - pad, max: high + pad };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export type TrendDot = { cx: number; cy: number; latest: boolean };

/**
 * The path and dots of a line through `points` (x in day numbers, y in tenths), in order. A single
 * day (or one point) puts x at the middle; same-day points share an x. y runs from 119 (domain
 * minimum) to 1 (domain maximum), a 1px margin for the stroke. `latest` marks the last dot.
 */
export function trendLayout(
  points: readonly { x: number; y: number }[],
  xDomain: Domain,
  yDomain: Domain,
): { path: string; dots: TrendDot[] } {
  const xSpan = xDomain.max - xDomain.min;
  const ySpan = yDomain.max - yDomain.min;
  const dots = points.map((point, position): TrendDot => {
    const cx = xSpan > 0 ? ((point.x - xDomain.min) / xSpan) * TREND_WIDTH : TREND_WIDTH / 2;
    const cy = ySpan > 0 ? 119 - ((point.y - yDomain.min) / ySpan) * 118 : 59.5;
    return { cx: round2(cx), cy: round2(cy), latest: position === points.length - 1 };
  });
  const path = dots
    .map((dot, position) => `${position === 0 ? 'M' : 'L'} ${dot.cx} ${dot.cy}`)
    .join(' ');
  return { path, dots };
}

export const SPARKLINE_WIDTH = 72;
export const SPARKLINE_HEIGHT = 28;

/**
 * The path and dots of one lift's sparkline on a 72 x 28 viewBox (D-31). Points are spaced evenly by
 * index across x 2..70 (a single point sits at 36); y runs from 26 (the lift's own minimum) to 2
 * (its own maximum), so no axis is shared between lifts, and a flat series sits at 14. Only the last
 * value gets a dot.
 */
export function sparklineLayout(values: readonly number[]): {
  path: string;
  dots: { cx: number; cy: number }[];
} {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  const last = values.length - 1;
  const points = values.map((value, index) => ({
    cx: round2(last > 0 ? 2 + (index / last) * 68 : 36),
    cy: round2(span > 0 ? 26 - ((value - low) / span) * 24 : 14),
  }));
  const path = points
    .map((point, position) => `${position === 0 ? 'M' : 'L'} ${point.cx} ${point.cy}`)
    .join(' ');
  const lastPoint = points[last];
  return { path, dots: lastPoint === undefined ? [] : [lastPoint] };
}

export const RIR_HEIGHT = 96;

export type RirDot = { cx: number; cy: number; clipped: boolean; latest: boolean };

/** The RIR axis tops out at 3 RIR; larger session means are drawn at the top edge, hollow. */
export const RIR_TOP_TENTHS = 30;

/**
 * The path and dots of the average RIR trend on a 300 x 96 viewBox (D-33). x runs from the first
 * session day (0) to today (300) by date, so sessions on the same day share an x and the line joins
 * them vertically. y is fixed 0..3 RIR: 95 at 0 and 1 at 3, a 1px margin for the stroke, and a
 * value above 3 is flagged `clipped` and sits on the top edge. `latest` marks the last dot.
 */
export function rirLayout(
  points: readonly { day: number; tenths: number }[],
  firstDay: number,
  todayDay: number,
): { path: string; dots: RirDot[] } {
  const span = Math.max(todayDay - firstDay, 1);
  const dots = points.map(
    (point, position): RirDot => ({
      cx: round2(((point.day - firstDay) / span) * TREND_WIDTH),
      cy: round2(95 - (Math.min(point.tenths, RIR_TOP_TENTHS) / RIR_TOP_TENTHS) * 94),
      clipped: point.tenths > RIR_TOP_TENTHS,
      latest: position === points.length - 1,
    }),
  );
  const path = dots
    .map((dot, position) => `${position === 0 ? 'M' : 'L'} ${dot.cx} ${dot.cy}`)
    .join(' ');
  return { path, dots };
}

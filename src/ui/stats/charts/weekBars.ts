// Geometry for the weekly volume bars (STAT-01, D-30). Pure functions: the component only draws
// what these return, and the pointer mapping is tested without a layout engine.

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 120;
/** One unit of the 120 stays free for the baseline, so a bar tops out at 118. */
const BAR_SPAN = 118;
const BASELINE_Y = 119;
const ZERO_HEIGHT = 2;
const BAR_FILL = 0.8;

export type WeekBar = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** A week without volume, drawn as a 2px stub. */
  zero: boolean;
};

export type WeekBarsLayout = {
  bars: WeekBar[];
  /** Y of the complete-week average line; null when the range has no complete week. */
  averageY: number | null;
  viewWidth: number;
  viewHeight: number;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * One bar per week in viewBox units (300 x 120). Height is `kg / max(largest week, average)` so no
 * bar and not the average line is ever clipped; a week with 0 kg is a 2px stub, never absent.
 */
export function weekBarsLayout(kgs: number[], averageKg: number | null): WeekBarsLayout {
  const count = kgs.length;
  const slot = count === 0 ? 0 : VIEW_WIDTH / count;
  const scale = Math.max(...kgs, averageKg ?? 0, 1);
  const bars = kgs.map((kg, index) => {
    const zero = kg <= 0;
    const height = zero ? ZERO_HEIGHT : round2((kg / scale) * BAR_SPAN);
    return {
      x: round2(index * slot + (1 - BAR_FILL) * 0.5 * slot),
      y: round2(BASELINE_Y - height),
      width: round2(BAR_FILL * slot),
      height,
      zero,
    };
  });
  return {
    bars,
    averageY: averageKg === null ? null : round2(BASELINE_Y - (averageKg / scale) * BAR_SPAN),
    viewWidth: VIEW_WIDTH,
    viewHeight: VIEW_HEIGHT,
  };
}

/**
 * The bar nearest a pointer: `floor((x - left) / width * count)` clamped to the first and last bar,
 * so both chart edges are reachable and the shared edge of two bars belongs to the right one.
 */
export function indexAtX(x: number, left: number, width: number, count: number): number {
  if (count <= 0 || width <= 0) return 0;
  const index = Math.floor(((x - left) * count) / width);
  return Math.min(count - 1, Math.max(0, index));
}

/**
 * The selection after a press released on `picked`: the same bar tapped again without a drag
 * clears it; anything else selects `picked`.
 */
export function nextSelection(
  current: number | null,
  picked: number,
  moved: boolean,
): number | null {
  return !moved && current === picked ? null : picked;
}

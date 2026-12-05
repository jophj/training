// Integer rounding for stats (D-22). Every figure is computed from integers and rounded half up
// (half away from zero for signed values) exactly once, at the end; a delta is computed from the
// already-rounded values so the three numbers on screen always agree.

const MINUS = '−';

/** `numerator / denominator` rounded half up. For numerator >= 0 and denominator > 0. */
export function divRound(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** `numerator / denominator` in tenths, rounded half up: 7 / 2 is 35. */
export function ratioTenths(numerator: number, denominator: number): number {
  return divRound(10 * numerator, denominator);
}

/**
 * The change from `baseline` to `current` as a whole percent, half away from zero, or null when
 * there is no baseline or it is 0. Never returns -0.
 */
export function pctChange(current: number, baseline: number | null): number | null {
  if (baseline === null || baseline === 0) return null;
  const magnitude = divRound(Math.abs(current - baseline) * 100, baseline);
  if (magnitude === 0) return 0;
  return current > baseline ? magnitude : -magnitude;
}

/** "+7%", "0%", "−4%" (U+2212 minus) or "—" when there is no figure. */
export function formatSignedPercent(pct: number | null): string {
  if (pct === null) return '—';
  if (pct === 0) return '0%';
  return pct > 0 ? `+${pct}%` : `${MINUS}${Math.abs(pct)}%`;
}

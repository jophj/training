// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { WeeklyVolume } from '../../domain/stats/weeklyVolume';
import { addWeeks, type RangeId, type YMD } from '../../domain/stats/weeks';
import { formatWeekDay } from '../copy/stats';
import { render } from '../test/render';
import { WeeklyVolumeCard } from './WeeklyVolumeCard';

afterEach(cleanup);

const TODAY = '2026-12-09';
const CURRENT_WEEK = '2026-12-07';

/** `kgs.length` weeks ending at `lastWeek`, oldest first; the last one is the current week. */
function figuresFor(
  kgs: number[],
  options: { lastWeek?: YMD; averageKg?: number | null; hasSessions?: boolean } = {},
): WeeklyVolume {
  const lastWeek = options.lastWeek ?? CURRENT_WEEK;
  const weeks = kgs.map((kg, index) => ({
    week: addWeeks(lastWeek, index - (kgs.length - 1)),
    kg,
  }));
  const complete = kgs.slice(0, -1);
  const averageKg =
    options.averageKg !== undefined
      ? options.averageKg
      : complete.length === 0
        ? null
        : Math.round(complete.reduce((sum, kg) => sum + kg, 0) / complete.length);
  return {
    weeks,
    currentKg: kgs[kgs.length - 1] ?? 0,
    averageKg,
    completeWeekCount: complete.length,
    changePct: null,
    hasSessions: options.hasSessions ?? true,
  };
}

// Weeks 2026-09-21 .. 2026-12-07; the week of 30 Nov is 2,000 kg and the current week 1,600 kg.
const TWELVE = [1200, 1400, 1500, 1300, 1000, 1600, 1700, 1400, 1800, 1500, 2000, 1600];
const TWELVE_AVERAGE_TEXT = 'Avg of 11 complete weeks · 1,491 kg';

function renderCard(figures: WeeklyVolume, range: RangeId = '12w') {
  return render(<WeeklyVolumeCard figures={figures} range={range} today={TODAY} />);
}

describe('WeeklyVolumeCard bars', () => {
  it('names the chart image and carries a sibling table with one body row per week', () => {
    renderCard(figuresFor(TWELVE));
    // en-GB abbreviates September as "Sept" or "Sep" depending on the ICU build: ask the formatter.
    const first = formatWeekDay('2026-09-21', 2026);
    const img = screen.getByRole('img', {
      name: `Weekly volume, Last 12 weeks: 12 weeks from the week of ${first} to this week. This week so far 1,600 kg.`,
    });
    const table = screen.getByRole('table', { name: 'Weekly volume by week' });
    expect(img.parentElement).toBe(table.parentElement);
    expect(table.querySelectorAll('tbody tr')).toHaveLength(12);
    expect(within(table).getByRole('columnheader', { name: 'Week of' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'kg' })).toBeTruthy();
  });

  it('starts on the current week and steps back to a past week with ArrowLeft', () => {
    renderCard(figuresFor(TWELVE));
    const slider = screen.getByRole('slider', { name: 'Select week' });
    expect(slider.getAttribute('aria-valuenow')).toBe('12');
    expect(slider.getAttribute('aria-valuemin')).toBe('1');
    expect(slider.getAttribute('aria-valuemax')).toBe('12');
    expect(screen.getByText(TWELVE_AVERAGE_TEXT)).toBeTruthy();

    fireEvent.keyDown(slider, { key: 'ArrowLeft' });

    expect(slider.getAttribute('aria-valuenow')).toBe('11');
    expect(screen.getByText('Week of 30 Nov · 2,000 kg')).toBeTruthy();
    expect(slider.getAttribute('aria-valuetext')).toBe('Week of 30 Nov · 2,000 kg');
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

/** The slider layer with a 360px wide box and a stubbed pointer capture API (no layout in happy-dom). */
function sizedSlider(width = 360) {
  const slider = screen.getByRole('slider', { name: 'Select week' });
  slider.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: width, bottom: 120, width, height: 120, x: 0, y: 0 }) as DOMRect;
  slider.setPointerCapture = vi.fn();
  slider.releasePointerCapture = vi.fn();
  return slider;
}

function valueNow(slider: HTMLElement): string | null {
  return slider.getAttribute('aria-valuenow');
}

function outsideTables(elements: HTMLElement[]): HTMLElement[] {
  return elements.filter((element) => element.closest('table') === null);
}

describe('WeeklyVolumeCard week selector', () => {
  it('selects the week under the finger on pointer down and follows a horizontal drag', () => {
    renderCard(figuresFor(TWELVE));
    const slider = sizedSlider();

    fireEvent.pointerDown(slider, { clientX: 15, pointerId: 1 });
    expect(valueNow(slider)).toBe('1');
    expect(
      screen.getByText(`Week of ${formatWeekDay('2026-09-21', 2026)} · 1,200 kg`),
    ).toBeTruthy();

    fireEvent.pointerMove(slider, { clientX: 345, pointerId: 1 });
    expect(valueNow(slider)).toBe('12');
    expect(screen.getByText('This week so far · 1,600 kg')).toBeTruthy();

    fireEvent.pointerUp(slider, { clientX: 345, pointerId: 1 });
    expect(slider.setPointerCapture).toHaveBeenCalledTimes(1);
    expect(slider.releasePointerCapture).toHaveBeenCalledTimes(1);
  });

  it('ignores pointer moves that do not follow a press', () => {
    renderCard(figuresFor(TWELVE));
    const slider = sizedSlider();

    fireEvent.pointerMove(slider, { clientX: 15, pointerId: 1 });

    expect(valueNow(slider)).toBe('12');
    expect(screen.getByText(TWELVE_AVERAGE_TEXT)).toBeTruthy();
  });

  it('clears the selection when the selected bar is tapped again without moving', () => {
    renderCard(figuresFor(TWELVE));
    const slider = sizedSlider();

    fireEvent.pointerDown(slider, { clientX: 15, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientX: 15, pointerId: 1 });
    expect(valueNow(slider)).toBe('1');

    fireEvent.pointerDown(slider, { clientX: 20, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientX: 20, pointerId: 1 });

    expect(valueNow(slider)).toBe('12');
    expect(screen.getByText(TWELVE_AVERAGE_TEXT)).toBeTruthy();
  });

  it('keeps the week when the press on the selected bar became a drag', () => {
    renderCard(figuresFor(TWELVE));
    const slider = sizedSlider();
    fireEvent.pointerDown(slider, { clientX: 15, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientX: 15, pointerId: 1 });

    fireEvent.pointerDown(slider, { clientX: 15, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientX: 75, pointerId: 1 });
    fireEvent.pointerMove(slider, { clientX: 15, pointerId: 1 });
    fireEvent.pointerUp(slider, { clientX: 15, pointerId: 1 });

    expect(valueNow(slider)).toBe('1');
  });

  it('releases the pointer when the gesture is cancelled', () => {
    renderCard(figuresFor(TWELVE));
    const slider = sizedSlider();

    fireEvent.pointerDown(slider, { clientX: 15, pointerId: 1 });
    fireEvent.pointerCancel(slider, { pointerId: 1 });
    fireEvent.pointerMove(slider, { clientX: 345, pointerId: 1 });

    expect(slider.releasePointerCapture).toHaveBeenCalledTimes(1);
    expect(valueNow(slider)).toBe('1');
  });

  it('jumps to the first week with Home and the current week with End', () => {
    renderCard(figuresFor(TWELVE));
    const slider = screen.getByRole('slider', { name: 'Select week' });

    fireEvent.keyDown(slider, { key: 'Home' });
    expect(valueNow(slider)).toBe('1');

    fireEvent.keyDown(slider, { key: 'End' });
    expect(valueNow(slider)).toBe('12');
    expect(screen.getByText('This week so far · 1,600 kg')).toBeTruthy();
  });

  it('clamps ArrowLeft at the first week and ArrowRight at the current week', () => {
    renderCard(figuresFor(TWELVE));
    const slider = screen.getByRole('slider', { name: 'Select week' });

    fireEvent.keyDown(slider, { key: 'Home' });
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(valueNow(slider)).toBe('1');

    fireEvent.keyDown(slider, { key: 'End' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(valueNow(slider)).toBe('12');
  });

  it('clears the selection when the range changes and keeps it for new figures of the same range', () => {
    const twelve = figuresFor(TWELVE);
    const { rerender } = renderCard(twelve);
    const slider = screen.getByRole('slider', { name: 'Select week' });
    fireEvent.keyDown(slider, { key: 'Home' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(valueNow(slider)).toBe('3');

    rerender(<WeeklyVolumeCard figures={figuresFor(TWELVE)} range="12w" today={TODAY} />);
    expect(valueNow(screen.getByRole('slider', { name: 'Select week' }))).toBe('3');

    const four = figuresFor([1400, 1800, 1500, 1100]);
    rerender(<WeeklyVolumeCard figures={four} range="4w" today={TODAY} />);

    const after = screen.getByRole('slider', { name: 'Select week' });
    expect(valueNow(after)).toBe('4');
    expect(after.getAttribute('aria-valuemax')).toBe('4');
    expect(document.querySelectorAll('rect[data-selected="true"]')).toHaveLength(0);
    expect(screen.getByText('Avg of 3 complete weeks · 1,567 kg')).toBeTruthy();
  });

  it('does not bring a selection back when the range returns to the one it was made in', () => {
    const { rerender } = renderCard(figuresFor(TWELVE));
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Select week' }), { key: 'Home' });

    rerender(
      <WeeklyVolumeCard figures={figuresFor([1400, 1800, 1500, 1100])} range="4w" today={TODAY} />,
    );
    rerender(<WeeklyVolumeCard figures={figuresFor(TWELVE)} range="12w" today={TODAY} />);

    expect(valueNow(screen.getByRole('slider', { name: 'Select week' }))).toBe('12');
    expect(document.querySelectorAll('rect[data-selected="true"]')).toHaveLength(0);
  });

  it('marks the current bar and the selected past bar, never the largest week', () => {
    renderCard(figuresFor(TWELVE));
    const rects = Array.from(document.querySelectorAll('svg rect'));
    expect(rects).toHaveLength(12);
    expect(document.querySelectorAll('rect[data-current="true"]')).toHaveLength(1);
    expect(rects[11]?.getAttribute('data-current')).toBe('true');
    expect(document.querySelectorAll('rect[data-selected="true"]')).toHaveLength(0);

    fireEvent.keyDown(screen.getByRole('slider', { name: 'Select week' }), { key: 'ArrowLeft' });

    // The week of 30 Nov (index 10) is both the selected and the largest week.
    expect(rects[10]?.getAttribute('data-selected')).toBe('true');
    expect(document.querySelectorAll('rect[data-selected="true"]')).toHaveLength(1);
    expect(rects[11]?.getAttribute('data-selected')).toBeNull();
    expect(rects[4]?.getAttribute('data-selected')).toBeNull();
    expect(rects[4]?.getAttribute('data-current')).toBeNull();
  });

  it('does not mark the current week as selected when it is the selected week', () => {
    renderCard(figuresFor(TWELVE));
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Select week' }), { key: 'End' });
    const current = document.querySelector('rect[data-current="true"]');
    expect(current?.getAttribute('data-selected')).toBeNull();
  });

  it('draws the average line only when a complete week exists', () => {
    const { unmount } = renderCard(figuresFor(TWELVE));
    expect(screen.queryByTestId('average-line')).not.toBeNull();
    unmount();

    renderCard(figuresFor([800]));
    expect(screen.queryByTestId('average-line')).toBeNull();
    expect(screen.getByText('No complete week in this range.')).toBeTruthy();
  });

  it('draws 52 bars and appends the year to an axis date from the previous year', () => {
    const kgs = Array.from({ length: 52 }, (_, index) => 1000 + index * 10);
    renderCard(figuresFor(kgs), '1y');

    expect(document.querySelectorAll('svg rect')).toHaveLength(52);
    const slider = screen.getByRole('slider', { name: 'Select week' });
    expect(slider.getAttribute('aria-valuemax')).toBe('52');
    expect(outsideTables(screen.getAllByText('15 Dec 2025'))).toHaveLength(1);
    expect(screen.getByText('this week')).toBeTruthy();
    expect(
      screen.getByRole('table', { name: 'Weekly volume by week' }).querySelectorAll('tbody tr'),
    ).toHaveLength(52);
  });

  it('shows no chart when the range holds no session', () => {
    renderCard(figuresFor([0, 0, 0], { hasSessions: false }));
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByText('No sessions in this range.')).toBeTruthy();
  });
});

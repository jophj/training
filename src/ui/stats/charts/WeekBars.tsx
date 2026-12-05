import { Box, chakra, VisuallyHidden } from '@chakra-ui/react';
import { type KeyboardEvent, type PointerEvent, useRef } from 'react';
import { statsCopy } from '../../copy/stats';
import { indexAtX, nextSelection, weekBarsLayout } from './weekBarsLayout';

const Svg = chakra('svg');
const Rect = chakra('rect');
const Line = chakra('line');

export interface WeekBarsProps {
  /** Whole kg per range week, oldest first. */
  weeks: number[];
  /** Mean of the complete weeks in whole kg, or null when the range has none. */
  averageKg: number | null;
  /** Index of the current week (the last bar). */
  currentIndex: number;
  /** The selected week, or null for none. */
  selected: number | null;
  onSelect: (index: number | null) => void;
  /** The accessible name of the chart image. */
  chartName: string;
  /** The text the slider announces: the same string the card shows as its readout. */
  valueText: string;
  /** The same figures as text, one row per week: the formatted Monday and the kg. */
  tableRows: { week: string; kg: string }[];
}

type Press = { index: number; wasSelected: boolean; moved: boolean };

function barFill(index: number, currentIndex: number, selected: number | null): string {
  if (index === currentIndex) return 'accent.solid';
  return index === selected ? 'fg' : 'fg.subtle';
}

/**
 * The weekly volume bars (STAT-01, D-30): one square bar per range week, oldest left, current week
 * right, with a dashed line at the complete-week mean. A transparent slider layer over the SVG
 * selects the week nearest the finger (pointer down or a horizontal drag; `touch-action: pan-y`
 * keeps vertical scrolling native), so 52 bars of about 5px stay usable. The SVG is an image with
 * a name; a visually hidden table beside it carries every figure as text (D-23). Nothing animates.
 */
export function WeekBars({
  weeks,
  averageKg,
  currentIndex,
  selected,
  onSelect,
  chartName,
  valueText,
  tableRows,
}: WeekBarsProps) {
  const copy = statsCopy.weeklyVolume;
  const count = weeks.length;
  const layout = weekBarsLayout(weeks, averageKg);
  const press = useRef<Press | null>(null);

  function indexAt(event: PointerEvent<HTMLDivElement>): number {
    const rect = event.currentTarget.getBoundingClientRect();
    return indexAtX(event.clientX, rect.left, rect.width, count);
  }

  function handleDown(event: PointerEvent<HTMLDivElement>) {
    const index = indexAt(event);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    press.current = { index, wasSelected: selected === index, moved: false };
    onSelect(index);
  }

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    const current = press.current;
    if (current === null) return;
    const index = indexAt(event);
    if (index !== current.index) current.moved = true;
    onSelect(index);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    press.current = null;
  }

  function handleUp(event: PointerEvent<HTMLDivElement>) {
    const current = press.current;
    if (current !== null) {
      const picked = nextSelection(
        current.wasSelected ? current.index : null,
        current.index,
        current.moved,
      );
      if (picked === null) onSelect(null);
    }
    release(event);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const from = selected ?? currentIndex;
    let next: number;
    if (event.key === 'ArrowLeft') next = Math.max(0, from - 1);
    else if (event.key === 'ArrowRight') next = Math.min(count - 1, from + 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = currentIndex;
    else return;
    event.preventDefault();
    onSelect(next);
  }

  return (
    <Box>
      <Box position="relative" h="120px">
        <Svg
          viewBox={`0 0 ${layout.viewWidth} ${layout.viewHeight}`}
          preserveAspectRatio="none"
          w="100%"
          h="120px"
          display="block"
          role="img"
          aria-label={chartName}
        >
          {layout.bars.map((bar, index) => (
            <Rect
              // biome-ignore lint/suspicious/noArrayIndexKey: the bars are a fixed ordered list, one per week
              key={index}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              fill={barFill(index, currentIndex, selected)}
              data-current={index === currentIndex ? 'true' : undefined}
              data-selected={index === selected && index !== currentIndex ? 'true' : undefined}
            />
          ))}
          <Line
            x1={0}
            x2={layout.viewWidth}
            y1={layout.viewHeight - 0.5}
            y2={layout.viewHeight - 0.5}
            stroke="border"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {layout.averageY === null ? null : (
            <Line
              data-testid="average-line"
              x1={0}
              x2={layout.viewWidth}
              y1={layout.averageY}
              y2={layout.averageY}
              stroke="fg.muted"
              strokeWidth={1}
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </Svg>
        <VisuallyHidden asChild>
          <table>
            <caption>{copy.tableCaption}</caption>
            <thead>
              <tr>
                <th>{copy.tableWeek}</th>
                <th>{copy.tableKg}</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row.week}>
                  <td>{row.week}</td>
                  <td>{row.kg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </VisuallyHidden>
        <Box
          position="absolute"
          inset="0"
          role="slider"
          tabIndex={0}
          aria-label={copy.selectWeek}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={(selected ?? currentIndex) + 1}
          aria-valuetext={valueText}
          touchAction="pan-y"
          cursor="pointer"
          outline="none"
          _focusVisible={{
            outline: '2px solid',
            outlineColor: 'accent.solid',
            outlineOffset: '2px',
          }}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={release}
          onKeyDown={handleKeyDown}
        />
      </Box>
    </Box>
  );
}

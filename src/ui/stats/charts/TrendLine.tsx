import { chakra, HStack, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { formatTenths } from '../../../domain/stats/e1rm';
import { exerciseHistoryCopy } from '../../copy/exerciseHistory';
import { statsCopy } from '../../copy/stats';
import {
  paddedDomain,
  RIR_HEIGHT,
  rirLayout,
  TREND_DOT_LIMIT,
  TREND_HEIGHT,
  TREND_WIDTH,
  trendLayout,
} from './lineGeometry';

const Svg = chakra('svg');
const Path = chakra('path');
const Circle = chakra('circle');

/**
 * A dot of radius 3 in screen pixels. The charts stretch their viewBox to the card width, which
 * turns a circle of radius 3 into an ellipse; a stroke with `non-scaling-stroke` keeps its shape,
 * so the dot is the stroke of a circle with next to no radius. A clipped value is a hollow dot.
 */
function Dot({ cx, cy, clipped = false }: { cx: number; cy: number; clipped?: boolean }) {
  return (
    <>
      <Circle
        cx={cx}
        cy={cy}
        r="0.01"
        fill="none"
        stroke="fg"
        strokeWidth={clipped ? '8' : '6'}
        vectorEffect="non-scaling-stroke"
        data-clipped={clipped ? 'true' : undefined}
      />
      {clipped ? (
        <Path
          d={`M ${cx} ${cy} h 0`}
          fill="none"
          stroke="bg.panel"
          strokeWidth="4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </>
  );
}

/** Width of the y-axis column (D-23) and the 8px gap (`gap="2"`) between it and the plot. */
const AXIS_WIDTH = '40px';
const AXIS_OFFSET = 'calc(40px + 8px)';

export interface E1rmTrendLineProps {
  variant: 'e1rm';
  /** Oldest first: `day` is a day number, `value` tenths of kg. At least one point. */
  points: readonly { day: number; value: number }[];
  /** The accessible name of the chart image. */
  name: string;
  tableCaption: string;
  /** One row per point, in the same order. */
  tableRows: readonly { dateText: string; valueText: string }[];
}

export interface RirTrendLineProps {
  variant: 'rir';
  /** Oldest first: `day` is a day number, `tenths` the session's mean RIR in tenths. */
  points: readonly { day: number; tenths: number }[];
  /** The day number of the first point's axis start (the first session) and of today. */
  firstDay: number;
  todayDay: number;
  /** The text under the left end of the axis: the first session's date. */
  firstDateText: string;
  /** The accessible name of the chart image. */
  name: string;
  /** One row per point, in the same order; the headers come from the average RIR copy. */
  tableRows: readonly { dateText: string; valueText: string }[];
}

export type TrendLineProps = E1rmTrendLineProps | RirTrendLineProps;

/**
 * A line chart of one value per session. The 'e1rm' variant (D-23, D-38) has a y-axis column with
 * the highest and lowest value and a 120px SVG; the 'rir' variant (D-33) a fixed 0 to 3 RIR axis
 * and a 96px SVG. Both are `role="img"` with a name that states the figures, and a sibling
 * visually hidden table carries every value.
 */
export function TrendLine(props: TrendLineProps) {
  return props.variant === 'rir' ? <RirTrend {...props} /> : <E1rmTrend {...props} />;
}

function E1rmTrend({ points, name, tableCaption, tableRows }: E1rmTrendLineProps) {
  const values = points.map((point) => point.value);
  const first = points[0];
  const last = points[points.length - 1];
  if (first === undefined || last === undefined) return null;

  const { path, dots } = trendLayout(
    points.map((point) => ({ x: point.day, y: point.value })),
    { min: first.day, max: last.day },
    paddedDomain(values),
  );
  const drawn = points.length <= TREND_DOT_LIMIT ? dots : dots.filter((dot) => dot.latest);
  const firstDate = tableRows[0]?.dateText;
  const lastDate = tableRows[tableRows.length - 1]?.dateText;

  return (
    <Stack gap="1">
      <HStack gap="2" align="stretch">
        <Stack
          w={AXIS_WIDTH}
          h={`${TREND_HEIGHT}px`}
          flexShrink="0"
          justify="space-between"
          aria-hidden="true"
        >
          <Text fontSize="13px" color="fg.muted" lineHeight="1">
            {formatTenths(Math.max(...values))}
          </Text>
          <Text fontSize="13px" color="fg.muted" lineHeight="1">
            {formatTenths(Math.min(...values))}
          </Text>
        </Stack>
        <Svg
          viewBox={`0 0 ${TREND_WIDTH} ${TREND_HEIGHT}`}
          preserveAspectRatio="none"
          flex="1"
          minW="0"
          // The dots of the first and last point stand half outside the plot.
          overflow="visible"
          h={`${TREND_HEIGHT}px`}
          role="img"
          aria-label={name}
        >
          <Path
            d={path}
            fill="none"
            stroke="fg"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {drawn.map((dot, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: dots are positional; same-day points can share cx and cy
            <Dot key={position} cx={dot.cx} cy={dot.cy} />
          ))}
        </Svg>
      </HStack>
      <VisuallyHidden asChild>
        <table>
          <caption>{tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{exerciseHistoryCopy.e1rm.tableDate}</th>
              <th scope="col">{exerciseHistoryCopy.e1rm.tableKg}</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((row, position) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and never reorder
              <tr key={position}>
                <td>{row.dateText}</td>
                <td>{row.valueText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </VisuallyHidden>
      <HStack justify="space-between" pl={AXIS_OFFSET} aria-hidden="true">
        <Text fontSize="13px" color="fg.muted">
          {firstDate}
        </Text>
        {points.length > 1 ? (
          <Text fontSize="13px" color="fg.muted">
            {lastDate}
          </Text>
        ) : null}
      </HStack>
    </Stack>
  );
}

/** Width of the RIR y-axis column; with the 8px gap the x labels are offset by 32px (D-33). */
const RIR_AXIS_WIDTH = '24px';
const RIR_AXIS_OFFSET = 'calc(24px + 8px)';

/** The grid lines at 0, 1.5 and 3 RIR, in the 96px viewBox. */
const RIR_GRID = [1, 48, 95] as const;

function RirTrend({
  points,
  firstDay,
  todayDay,
  firstDateText,
  name,
  tableRows,
}: RirTrendLineProps) {
  const copy = statsCopy.avgRir;
  if (points.length === 0) return null;
  const { path, dots } = rirLayout(points, firstDay, todayDay);
  const drawn = points.length <= TREND_DOT_LIMIT ? dots : dots.filter((dot) => dot.latest);

  return (
    <Stack gap="1">
      <HStack gap="2" align="stretch">
        <Stack
          w={RIR_AXIS_WIDTH}
          h={`${RIR_HEIGHT}px`}
          flexShrink="0"
          justify="space-between"
          aria-hidden="true"
        >
          {[copy.axisTop, copy.axisMid, copy.axisBottom].map((label) => (
            <Text key={label} fontSize="13px" color="fg.muted" lineHeight="1">
              {label}
            </Text>
          ))}
        </Stack>
        <Svg
          viewBox={`0 0 ${TREND_WIDTH} ${RIR_HEIGHT}`}
          preserveAspectRatio="none"
          flex="1"
          minW="0"
          overflow="visible"
          h={`${RIR_HEIGHT}px`}
          role="img"
          aria-label={name}
        >
          {RIR_GRID.map((y) => (
            <Path
              key={y}
              d={`M 0 ${y} L ${TREND_WIDTH} ${y}`}
              fill="none"
              stroke="border"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <Path
            d={path}
            fill="none"
            stroke="fg"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {drawn.map((dot, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: dots are positional; same-day points can share cx and cy
            <Dot key={position} cx={dot.cx} cy={dot.cy} clipped={dot.clipped} />
          ))}
        </Svg>
      </HStack>
      <VisuallyHidden asChild>
        <table>
          <caption>{copy.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.tableDate}</th>
              <th scope="col">{copy.tableRir}</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((row, position) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and never reorder
              <tr key={position}>
                <td>{row.dateText}</td>
                <td>{row.valueText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </VisuallyHidden>
      <HStack justify="space-between" pl={RIR_AXIS_OFFSET} aria-hidden="true">
        <Text fontSize="13px" color="fg.muted">
          {firstDateText}
        </Text>
        <Text fontSize="13px" color="fg.muted">
          {copy.today}
        </Text>
      </HStack>
    </Stack>
  );
}

import { chakra, HStack, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { formatTenths } from '../../../domain/stats/e1rm';
import { exerciseHistoryCopy } from '../../copy/exerciseHistory';
import {
  paddedDomain,
  TREND_DOT_LIMIT,
  TREND_HEIGHT,
  TREND_WIDTH,
  trendLayout,
} from './lineGeometry';

const Svg = chakra('svg');
const Path = chakra('path');
const Circle = chakra('circle');

/** Width of the y-axis column (D-23) and the 8px gap (`gap="2"`) between it and the plot. */
const AXIS_WIDTH = '40px';
const AXIS_OFFSET = 'calc(40px + 8px)';

export interface TrendLineProps {
  variant: 'e1rm';
  /** Oldest first: `day` is a day number, `value` tenths of kg. At least one point. */
  points: readonly { day: number; value: number }[];
  /** The accessible name of the chart image. */
  name: string;
  tableCaption: string;
  /** One row per point, in the same order. */
  tableRows: readonly { dateText: string; valueText: string }[];
}

/**
 * A line chart of one value per session (D-23, D-38): a y-axis column with the highest and lowest
 * value, a 120px high SVG, the first and latest dates underneath. The picture is `role="img"` with
 * a name that states the figures; the sibling visually hidden table carries every value.
 */
export function TrendLine({ points, name, tableCaption, tableRows }: TrendLineProps) {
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
            <Circle key={position} cx={dot.cx} cy={dot.cy} r="3" fill="fg" />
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

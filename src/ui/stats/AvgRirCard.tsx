import { HStack, Text } from '@chakra-ui/react';
import { useMemo } from 'react';
import { avgRir } from '../../domain/stats/avgRir';
import { formatTenths } from '../../domain/stats/e1rm';
import type { StatsBase } from '../../domain/stats/statsBase';
import { dayNumber, fromDayNumber, type RangeId } from '../../domain/stats/weeks';
import { formatWeekDay, statsCopy } from '../copy/stats';
import { TrendLine } from './charts/TrendLine';
import { StatCard } from './StatCard';

/** Session means above 3 RIR (30 tenths) are drawn on the top edge and listed in the name. */
const AXIS_TOP_TENTHS = 30;

export interface AvgRirCardProps {
  base: StatsBase;
  /** The range the figures belong to (names the comparison line). */
  range: RangeId;
}

/**
 * STAT-06: the mean of the per-session mean RIR over the range, against the same figure for the
 * window before it, and one point per session on a fixed 0 to 3 RIR axis. Every figure is `fg`:
 * a lower or higher RIR is never graded by colour.
 */
export function AvgRirCard({ base, range }: AvgRirCardProps) {
  const copy = statsCopy.avgRir;
  const { points, headlineTenths, previousTenths } = useMemo(() => avgRir(base), [base]);
  const first = points[0];
  const latest = points[points.length - 1];
  if (first === undefined || latest === undefined || headlineTenths === null) {
    return (
      <StatCard title={copy.title}>
        <Text fontSize="14px" color="fg.muted">
          {statsCopy.noSessionsInRange}
        </Text>
      </StatCard>
    );
  }

  const year = Number(base.today.slice(0, 4));
  const dateText = (day: number) => formatWeekDay(fromDayNumber(day), year);
  const rows = points.map((point) => ({
    dateText: dateText(point.day),
    valueText: formatTenths(point.tenths),
  }));
  const above = points.filter((point) => point.tenths > AXIS_TOP_TENTHS);
  const name =
    copy.chartName(points.length, dateText(first.day), formatTenths(latest.tenths)) +
    (above.length === 0
      ? ''
      : `${copy.clipped(
          above
            .map((point) => copy.clippedItem(dateText(point.day), formatTenths(point.tenths)))
            .join(', '),
        )}.`);
  const short = statsCopy.range.short[range];

  return (
    <StatCard title={copy.title} caption={copy.sessions(points.length)}>
      <HStack align="baseline" gap="2" flexWrap="wrap">
        <Text
          fontFamily="heading"
          fontSize="34px"
          fontWeight="semibold"
          color="fg"
          lineHeight="1.1"
        >
          {formatTenths(headlineTenths)}
        </Text>
        <Text fontSize="16px" color="fg.muted">
          {previousTenths === null
            ? copy.avgOnly(short)
            : copy.compare(short, formatTenths(previousTenths))}
        </Text>
      </HStack>
      <TrendLine
        variant="rir"
        points={points.map((point) => ({ day: point.day, tenths: point.tenths }))}
        firstDay={first.day}
        todayDay={dayNumber(base.today)}
        firstDateText={dateText(first.day)}
        name={name}
        tableRows={rows}
      />
    </StatCard>
  );
}

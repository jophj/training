import { HStack, Stack, Text } from '@chakra-ui/react';
import { formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import type { ExerciseTrend } from '../../domain/stats/exerciseHistory';
import { dayNumber } from '../../domain/stats/weeks';
import { exerciseHistoryCopy } from '../copy/exerciseHistory';
import { formatSessionDate } from '../copy/volume';
import { TrendLine } from './charts/TrendLine';
import { StatCard } from './StatCard';

export interface ExerciseTrendCardProps {
  trend: ExerciseTrend;
}

/**
 * HIST-03 / STAT-02: the e1RM of one exercise per finished session. The headline is the latest
 * session's top set, the change line runs from the first session, the chart shows every session.
 * Nothing marks a new best: it is just the latest number (D-09). With no eligible set the card
 * keeps its title and says so in one line.
 */
export function ExerciseTrendCard({ trend }: ExerciseTrendCardProps) {
  const copy = exerciseHistoryCopy.e1rm;
  const { latest, first, points } = trend;
  if (latest === null || first === null) {
    return (
      <StatCard title={copy.title} caption={copy.caption}>
        <Text fontSize="14px" color="fg.muted">
          {exerciseHistoryCopy.e1rm.empty}
        </Text>
      </StatCard>
    );
  }

  const rows = points.map((point) => ({
    dateText: formatSessionDate(point.session.localDate),
    valueText: formatTenths(point.top.tenths),
  }));
  const firstText = formatSessionDate(first.session.localDate);
  const latestText = formatSessionDate(latest.session.localDate);

  return (
    <StatCard title={copy.title} caption={copy.caption}>
      <Stack gap="1">
        <Text fontSize="13px" color="fg.muted">
          {copy.latest(latestText)}
        </Text>
        <HStack align="baseline" gap="2" flexWrap="wrap">
          <Text
            fontFamily="heading"
            fontSize="34px"
            fontWeight="semibold"
            color="fg"
            lineHeight="1.1"
          >
            {formatTenths(latest.top.tenths)}
          </Text>
          {points.length === 1 ? (
            <Text fontSize="16px" color="fg.muted">
              {copy.oneSession}
            </Text>
          ) : (
            <Text fontSize="16px" color="fg.muted">
              <Text as="span" fontWeight="semibold" color="fg">
                {formatDeltaTenths(latest.top.tenths, first.top.tenths)}
              </Text>
              {copy.since(firstText)}
            </Text>
          )}
        </HStack>
      </Stack>
      <TrendLine
        variant="e1rm"
        points={points.map((point) => ({
          day: dayNumber(point.session.localDate),
          value: point.top.tenths,
        }))}
        name={copy.chartName(points.length, firstText, latestText, formatTenths(latest.top.tenths))}
        tableCaption={copy.tableCaption}
        tableRows={rows}
      />
      <Text fontSize="13px" color="fg.muted">
        {copy.info}
      </Text>
    </StatCard>
  );
}

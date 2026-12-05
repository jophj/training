import { HStack, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { formatSignedPercent } from '../../domain/stats/rounding';
import type { WeeklyVolume } from '../../domain/stats/weeklyVolume';
import type { RangeId, YMD } from '../../domain/stats/weeks';
import { statsCopy } from '../copy/stats';
import { formatVolumeKg } from '../copy/volume';
import { StatCard } from './StatCard';

export interface WeeklyVolumeCardProps {
  figures: WeeklyVolume;
  range: RangeId;
  /** The stats today; the bar chart (05-05) labels its axis from it. */
  today: YMD;
}

function changeText(changePct: number | null, rangeInline: string): string {
  const copy = statsCopy.weeklyVolume;
  if (changePct === null) return copy.changeNone;
  if (changePct === 0) return copy.changeSame(rangeInline);
  return changePct > 0
    ? copy.changeMore(changePct, rangeInline)
    : copy.changeLess(Math.abs(changePct), rangeInline);
}

/**
 * STAT-01: this week's working volume against the mean of the complete weeks of the range. Every
 * delta renders in `fg` whatever its sign: colour never grades a result. The bar chart is added in
 * 05-05; the readout line is always rendered so the layout never moves.
 */
export function WeeklyVolumeCard({ figures, range }: WeeklyVolumeCardProps) {
  const copy = statsCopy.weeklyVolume;
  return (
    <StatCard title={copy.title} caption={copy.caption}>
      {figures.hasSessions ? (
        <>
          <Stack gap="1">
            <Text fontSize="13px" color="fg.muted">
              {copy.thisWeekSoFar}
            </Text>
            <HStack align="baseline" gap="2" flexWrap="wrap">
              <Text
                fontFamily="heading"
                fontSize="34px"
                fontWeight="semibold"
                color="fg"
                lineHeight="1.1"
              >
                {formatVolumeKg(figures.currentKg)}
              </Text>
              <VisuallyHidden>
                {changeText(figures.changePct, statsCopy.range.inline[range])}
              </VisuallyHidden>
              <HStack aria-hidden="true" align="baseline" gap="0">
                <Text as="span" fontSize="16px" fontWeight="semibold" color="fg">
                  {formatSignedPercent(figures.changePct)}
                </Text>
                <Text as="span" fontSize="16px" fontWeight="normal" color="fg.muted">
                  {copy.vsAvg(statsCopy.range.short[range])}
                </Text>
              </HStack>
            </HStack>
          </Stack>
          <Text fontSize="13px" color="fg.muted" aria-live="polite">
            {figures.averageKg === null
              ? statsCopy.noCompleteWeek
              : copy.readoutAvg(figures.completeWeekCount, formatVolumeKg(figures.averageKg))}
          </Text>
        </>
      ) : (
        <Text fontSize="14px" color="fg.muted">
          {statsCopy.noSessionsInRange}
        </Text>
      )}
    </StatCard>
  );
}

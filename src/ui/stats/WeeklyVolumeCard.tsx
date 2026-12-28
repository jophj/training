import { HStack, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { useState } from 'react';
import { formatSignedPercent } from '../../domain/stats/rounding';
import type { WeeklyVolume } from '../../domain/stats/weeklyVolume';
import type { RangeId, YMD } from '../../domain/stats/weeks';
import { formatWeekDay, statsCopy } from '../copy/stats';
import { formatVolumeKg } from '../copy/volume';
import { WeekBars } from './charts/WeekBars';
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

type Selection = { range: RangeId; index: number };

/**
 * STAT-01: this week's working volume against the mean of the complete weeks of the range. Every
 * delta renders in `fg` whatever its sign: colour never grades a result. Under the readout the weekly
 * bars show every week of the range; scrubbing or arrow keys select a week and the readout line
 * (always rendered, so the layout never moves) reads that week. A selection belongs to the range it
 * was made in: it reads as none once `range` changes, in the same render.
 */
export function WeeklyVolumeCard({ figures, range, today }: WeeklyVolumeCardProps) {
  const copy = statsCopy.weeklyVolume;
  const [picked, setPicked] = useState<Selection | null>(null);
  const { weeks } = figures;
  const count = weeks.length;
  const currentIndex = count - 1;
  const selected =
    picked !== null && picked.range === range && picked.index < count ? picked.index : null;
  // A selection left over from another range is dropped for good (adjusting state while rendering,
  // so no frame draws it), so returning to that range later does not bring it back.
  if (picked !== null && selected === null) setPicked(null);
  const year = Number(today.slice(0, 4));
  const first = weeks[0];
  const dayText = (index: number) => formatWeekDay(weeks[index]?.week ?? '', year);

  let readout: string;
  if (selected === null) {
    readout =
      figures.averageKg === null
        ? statsCopy.noCompleteWeek
        : copy.readoutAvg(figures.completeWeekCount, formatVolumeKg(figures.averageKg));
  } else if (selected === currentIndex) {
    readout = copy.readoutThisWeek(formatVolumeKg(weeks[selected]?.kg ?? 0));
  } else {
    readout = copy.readoutWeek(dayText(selected), formatVolumeKg(weeks[selected]?.kg ?? 0));
  }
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
                {/* pre keeps the space the copy starts with: a flex item drops it otherwise. */}
                <Text
                  as="span"
                  fontSize="16px"
                  fontWeight="normal"
                  color="fg.muted"
                  whiteSpace="pre"
                >
                  {copy.vsAvg(statsCopy.range.short[range])}
                </Text>
              </HStack>
            </HStack>
          </Stack>
          <Text fontSize="13px" color="fg.muted" aria-live="polite">
            {readout}
          </Text>
          {first === undefined ? null : (
            <Stack gap="1">
              <WeekBars
                weeks={weeks.map((entry) => entry.kg)}
                averageKg={figures.averageKg}
                currentIndex={currentIndex}
                selected={selected}
                onSelect={(index) => setPicked(index === null ? null : { range, index })}
                chartName={copy.chartName(
                  statsCopy.range.long[range],
                  count,
                  dayText(0),
                  formatVolumeKg(figures.currentKg),
                )}
                valueText={readout}
                tableRows={weeks.map((entry) => ({
                  week: formatWeekDay(entry.week, year),
                  kg: formatVolumeKg(entry.kg),
                }))}
              />
              <HStack justify="space-between" fontSize="13px" color="fg.muted">
                <Text as="span">{dayText(0)}</Text>
                <Text as="span">{copy.axisThisWeek}</Text>
              </HStack>
            </Stack>
          )}
        </>
      ) : (
        <Text fontSize="14px" color="fg.muted">
          {statsCopy.noSessionsInRange}
        </Text>
      )}
    </StatCard>
  );
}

import { Box, Button, HStack, SegmentGroup, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { useMemo, useRef, useState } from 'react';
import type { StatsSettings } from '../../db/settingsRepo';
import { formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { type MuscleRowFigures, muscleFigures } from '../../domain/stats/hardSets';
import { formatSignedPercent, pctChange } from '../../domain/stats/rounding';
import type { StatsBase } from '../../domain/stats/statsBase';
import type { RangeId } from '../../domain/stats/weeks';
import { formatRir } from '../../domain/units';
import { muscleGroupLabel } from '../copy/muscleGroups';
import { settingsCopy } from '../copy/settings';
import { statsCopy } from '../copy/stats';
import { formatVolumeKg } from '../copy/volume';
import { StatCard } from './StatCard';
import { ThresholdSheet } from './StatsSettingSheets';
import { type StatsSegment, setStatsSegment, useStatsView } from './viewState';

const SEGMENTS: readonly StatsSegment[] = ['hard', 'volume'];

function isSegment(value: string): value is StatsSegment {
  return (SEGMENTS as readonly string[]).includes(value);
}

export interface MuscleGroupCardProps {
  base: StatsBase;
  /** The range the figures belong to (names the average and the comparison span). */
  range: RangeId;
  settings: StatsSettings;
}

type RowView = {
  group: MuscleRowFigures['group'];
  valueText: string;
  deltaText: string;
  /** The row's figure for the bar; null draws an empty track. */
  value: number | null;
};

function rowView(row: MuscleRowFigures, segment: StatsSegment, hasComparison: boolean): RowView {
  if (segment === 'hard') {
    const { hardTenths, previousHardTenths } = row;
    return {
      group: row.group,
      value: hardTenths,
      valueText: hardTenths === null ? statsCopy.dash : formatTenths(hardTenths),
      deltaText:
        hasComparison && hardTenths !== null && previousHardTenths !== null
          ? formatDeltaTenths(hardTenths, previousHardTenths)
          : '',
    };
  }
  const { volumeKg, previousVolumeKg } = row;
  return {
    group: row.group,
    value: volumeKg,
    valueText: volumeKg === null ? statsCopy.dash : formatVolumeKg(volumeKg),
    deltaText:
      hasComparison && volumeKg !== null && previousVolumeKg !== null
        ? formatSignedPercent(pctChange(volumeKg, previousVolumeKg))
        : '',
  };
}

/**
 * STAT-03 / STAT-05: weekly hard sets and weekly volume per muscle group, with a fixed row order so
 * a row never moves on a mode or range change. The threshold button opens the 05-02 sheet; the
 * counts come from the in-memory fold, so a saved threshold re-renders them at once (STAT-04).
 * Bars and figures are `fg` tones only: nothing is graded.
 */
export function MuscleGroupCard({ base, range, settings }: MuscleGroupCardProps) {
  const copy = statsCopy.muscle;
  const { segment } = useStatsView();
  const max = settings.hardSetMaxRirHalves;
  const figures = useMemo(() => muscleFigures(base, max), [base, max]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const thresholdButton = useRef<HTMLButtonElement>(null);

  if (!figures.hasSessions) {
    return (
      <StatCard title={copy.title}>
        <Text fontSize="14px" color="fg.muted">
          {statsCopy.noSessionsInRange}
        </Text>
      </StatCard>
    );
  }

  const span = statsCopy.range.span[range];
  const rows = figures.rows.map((row) => rowView(row, segment, figures.hasComparison));
  const largest = rows.reduce((top, row) => Math.max(top, row.value ?? 0), 0);

  return (
    <StatCard title={copy.title}>
      <SegmentGroup.Root
        value={segment}
        onValueChange={(details) => {
          if (details.value && isSegment(details.value)) setStatsSegment(details.value);
        }}
        aria-label={copy.segmentGroup}
        display="flex"
        w="full"
        bg="bg.panel"
        borderRadius="16px"
      >
        <SegmentGroup.Indicator />
        {SEGMENTS.map((id) => (
          <SegmentGroup.Item
            key={id}
            value={id}
            flex="1"
            h="12"
            borderRadius="12px"
            cursor="pointer"
            color="fg.muted"
            _checked={{
              color: 'fg',
              bg: 'bg.muted',
              borderWidth: '1px',
              borderColor: 'border.emphasized',
            }}
          >
            <SegmentGroup.ItemText fontSize="16px" fontWeight="semibold">
              {id === 'hard' ? copy.hardSets : copy.volume}
            </SegmentGroup.ItemText>
            <SegmentGroup.ItemHiddenInput />
          </SegmentGroup.Item>
        ))}
      </SegmentGroup.Root>

      <HStack justify="space-between" align="center" minH="12">
        {segment === 'hard' ? (
          <Button
            ref={thresholdButton}
            type="button"
            colorPalette="gray"
            variant="subtle"
            h="12"
            px="4"
            fontSize="16px"
            fontWeight="semibold"
            aria-label={settingsCopy.stats.thresholdName(formatRir(max))}
            onClick={() => setSheetOpen(true)}
          >
            {settingsCopy.stats.thresholdValue(formatRir(max))}
          </Button>
        ) : (
          <Text fontSize="13px" color="fg.muted">
            {copy.kgCaption}
          </Text>
        )}
        <Text fontSize="13px" color="fg.muted">
          {copy.avg(statsCopy.range.short[range])}
        </Text>
      </HStack>

      <Stack gap="4">
        {rows.map((row) => {
          const label = muscleGroupLabel(row.group);
          const name =
            segment === 'hard'
              ? copy.rowHard(label, row.valueText, row.deltaText, span)
              : copy.rowVolume(label, row.valueText, row.deltaText, span);
          const percent = largest > 0 && row.value !== null ? (row.value / largest) * 100 : 0;
          return (
            <Stack key={row.group} role="group" aria-label={name} gap="1">
              <HStack justify="space-between" align="baseline" gap="2">
                <Text fontSize="16px" color="fg">
                  {label}
                </Text>
                <HStack gap="2" align="baseline">
                  <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" color="fg">
                    {row.valueText}
                  </Text>
                  <Text
                    fontSize="13px"
                    fontWeight="semibold"
                    color="fg"
                    minW="12"
                    textAlign="end"
                    whiteSpace="nowrap"
                  >
                    {row.deltaText}
                  </Text>
                </HStack>
              </HStack>
              <Box aria-hidden="true" h="2" borderRadius="full" bg="bg.muted" overflow="hidden">
                <Box h="full" borderRadius="full" bg="fg.muted" style={{ width: `${percent}%` }} />
              </Box>
            </Stack>
          );
        })}
      </Stack>

      {figures.completeWeekCount === 0 ? (
        <Text fontSize="13px" color="fg.muted">
          {statsCopy.noCompleteWeek}
        </Text>
      ) : null}

      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      <ThresholdSheet
        open={sheetOpen}
        value={max}
        onClose={() => setSheetOpen(false)}
        onSaved={setAnnouncement}
        returnFocusTo={() => thresholdButton.current}
      />
    </StatCard>
  );
}

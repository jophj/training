import { Box, Button, Grid, HStack, Stack, Text, VisuallyHidden } from '@chakra-ui/react';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import type { StatsSettings } from '../../db/settingsRepo';
import { attendance } from '../../domain/stats/attendance';
import { formatTenths } from '../../domain/stats/e1rm';
import type { StatsBase } from '../../domain/stats/statsBase';
import type { RangeId } from '../../domain/stats/weeks';
import { settingsCopy } from '../copy/settings';
import { statsCopy } from '../copy/stats';
import { TrainingCalendar } from './charts/TrainingCalendar';
import { StatCard } from './StatCard';
import { TargetSheet } from './StatsSettingSheets';

export interface AttendanceCardProps {
  base: StatsBase;
  /** The range the weekly figures belong to (the calendar always covers 12 weeks). */
  range: RangeId;
  settings: StatsSettings;
}

interface FigureProps {
  /** The accessible name; absent while the figure cannot be computed. */
  name: string | undefined;
  caption: string;
  children: ReactNode;
}

function Figure({ name, caption, children }: FigureProps) {
  return (
    <Stack role="group" aria-label={name} gap="1" minW="0">
      <Text fontFamily="heading" fontSize="20px" fontWeight="semibold" color="fg" lineHeight="1.2">
        {children}
      </Text>
      <Text fontSize="13px" color="fg.muted">
        {caption}
      </Text>
    </Stack>
  );
}

interface SwatchProps {
  color: string;
  label: string;
}

function Swatch({ color, label }: SwatchProps) {
  return (
    <HStack gap="1">
      <Box aria-hidden="true" boxSize="12px" borderRadius="4px" bg={color} />
      <Text fontSize="13px" color="fg.muted">
        {label}
      </Text>
    </HStack>
  );
}

/**
 * STAT-07 / STAT-08: sessions per week, weeks at the target, the longest gap, the 12-week calendar
 * and this week against the target. The target button opens the 05-02 sheet; the figures come from
 * the in-memory fold, so a saved target re-renders them at once. Meeting the target changes only
 * the numbers: no streak, no colour, no progress bar.
 */
export function AttendanceCard({ base, range, settings }: AttendanceCardProps) {
  const copy = statsCopy.attendance;
  const target = settings.weeklySessionTarget;
  const figures = useMemo(() => attendance(base, target), [base, target]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const targetButton = useRef<HTMLButtonElement>(null);

  const perWeekText = figures.perWeekTenths === null ? null : formatTenths(figures.perWeekTenths);

  return (
    <StatCard title={copy.title} caption={statsCopy.range.long[range]}>
      <Grid templateColumns="repeat(3, minmax(0, 1fr))" columnGap="2">
        <Figure
          name={perWeekText === null ? undefined : copy.perWeekName(perWeekText)}
          caption={copy.perWeekCaption}
        >
          {perWeekText ?? statsCopy.dash}
        </Figure>
        <Figure
          name={
            figures.atTarget === null
              ? undefined
              : copy.atTargetName(figures.atTarget.k, figures.atTarget.n)
          }
          caption={copy.atTargetCaption}
        >
          {figures.atTarget === null ? (
            statsCopy.dash
          ) : (
            <>
              <span>{figures.atTarget.k}</span>
              <Text
                as="span"
                fontFamily="body"
                fontSize="16px"
                fontWeight="normal"
                color="fg.muted"
              >
                {copy.atTargetOf(figures.atTarget.n)}
              </Text>
            </>
          )}
        </Figure>
        <Figure
          name={figures.longestGap === null ? undefined : copy.gapName(figures.longestGap)}
          caption={copy.gapCaption}
        >
          {figures.longestGap === null ? statsCopy.dash : copy.gapValue(figures.longestGap)}
        </Figure>
      </Grid>

      <Stack gap="2">
        <Text fontSize="13px" color="fg.muted">
          {copy.calendarLabel}
        </Text>
        <TrainingCalendar
          weeks={figures.calendar}
          trainedDays={figures.trainedDays}
          today={base.today}
        />
      </Stack>

      <HStack gap="4" align="center" justify="space-between" flexWrap="wrap">
        <HStack gap="4">
          <Swatch color="accent.solid" label={copy.legendTrained} />
          <Swatch color="bg.muted" label={copy.legendRest} />
        </HStack>
        <Button
          ref={targetButton}
          type="button"
          colorPalette="gray"
          variant="subtle"
          h="12"
          px="4"
          fontSize="16px"
          fontWeight="semibold"
          aria-label={settingsCopy.stats.targetName(target)}
          onClick={() => setSheetOpen(true)}
        >
          {copy.targetButton(target)}
        </Button>
      </HStack>

      <HStack justify="space-between" align="baseline">
        <Text fontSize="13px" color="fg.muted">
          {copy.thisWeek}
        </Text>
        <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" color="fg">
          {copy.thisWeekValue(figures.thisWeekCount, target)}
        </Text>
      </HStack>

      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      <TargetSheet
        open={sheetOpen}
        value={target}
        onClose={() => setSheetOpen(false)}
        onSaved={setAnnouncement}
        returnFocusTo={() => targetButton.current}
      />
    </StatCard>
  );
}

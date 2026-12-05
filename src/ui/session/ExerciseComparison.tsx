import { Box, Button, HStack, Stack, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { remainderDisplay, wholeKg } from '../../domain/stats/volume';
import { formatKg } from '../../domain/units';
import { bodyweightCopy, formatEntryDate } from '../copy/bodyweight';
import { formatSessionDate, formatVolumeKg, volumeCopy } from '../copy/volume';
import type { ExerciseComparisonData } from '../hooks/useExerciseComparison';
import { BodyweightSheet } from './BodyweightSheet';
import { VolumeBar } from './VolumeBar';

/**
 * The expanded exercise card's Phase 3 slot (LOG-04): this exercise's volume against last time with
 * a small bar, and the date and set count of last time. Passing last time changes only numbers: no
 * colour, animation or praise.
 */
export function ExerciseComparison({ data }: { data: ExerciseComparisonData }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const copy = volumeCopy.card;
  const { current, last } = data;
  const currentKg = formatVolumeKg(wholeKg(current.volumeCentikg));
  const lastVolume = last?.figures.volumeCentikg ?? 0;
  // A bodyweight exercise with no bodyweight entry has an effective load of its added load only, so
  // a bare bodyweight set reads zero. That zero is "not known", never a figure to show (IN-02).
  const bodyweightUnknown = data.loadType === 'bodyweight' && !data.bodyweight.known;

  let volumeLine = null;
  let bar = null;
  if (last !== null && lastVolume > 0) {
    const remainder = remainderDisplay(lastVolume, current.volumeCentikg);
    const remainderKg = formatVolumeKg(remainder.kg);
    const toGo = remainder.kind === 'to-go';
    volumeLine = (
      <HStack align="baseline" columnGap="2" rowGap="1" flexWrap="wrap">
        <Text fontFamily="heading" fontSize="20px" fontWeight="semibold" lineHeight="1.2">
          {currentKg}
        </Text>
        <Text fontSize="13px" color="fg.muted">
          {copy.lastTotal(formatVolumeKg(wholeKg(lastVolume)))}
        </Text>
        <Box
          ml="auto"
          fontSize="13px"
          fontWeight="semibold"
          aria-label={toGo ? copy.toGoLabel(remainderKg) : copy.overLabel(remainderKg)}
        >
          {toGo ? copy.toGo(remainderKg) : copy.over(remainderKg)}
        </Box>
      </HStack>
    );
    bar = (
      <Box mt="1" mb="1">
        <VolumeBar lastCentikg={lastVolume} currentCentikg={current.volumeCentikg} size="sm" />
      </Box>
    );
  } else if (last !== null || current.workingCount > 0) {
    // Last time had no working volume, or there is no last time but sets exist: the figure alone.
    volumeLine = (
      <Text fontFamily="heading" fontSize="20px" fontWeight="semibold" lineHeight="1.2">
        {copy.currentKg(
          bodyweightUnknown && current.volumeCentikg === 0 ? copy.missing : currentKg,
        )}
      </Text>
    );
  }

  const unknownIfZero = (tenths: number | null) =>
    bodyweightUnknown && tenths === 0 ? null : tenths;
  const thisTenths = unknownIfZero(current.topE1rmTenths);
  const lastTenths = unknownIfZero(last?.figures.topE1rmTenths ?? null);
  // A missing side reads a dash; the line is absent when neither side has an eligible set. The
  // difference never changes colour with its sign.
  const e1rmLine =
    thisTenths === null && lastTenths === null ? null : (
      <HStack align="baseline" columnGap="2" rowGap="1" flexWrap="wrap">
        <Text fontSize="13px" color="fg.muted">
          {copy.e1rmLabel}
        </Text>
        <Text fontFamily="heading" fontSize="16px" fontWeight="semibold">
          {thisTenths === null ? copy.missing : formatTenths(thisTenths)}
        </Text>
        <Text fontSize="13px" color="fg.muted">
          {copy.e1rmLast(lastTenths === null ? copy.missing : formatTenths(lastTenths))}
        </Text>
        {thisTenths !== null && lastTenths !== null ? (
          <Text ml="auto" fontSize="13px" fontWeight="semibold">
            {formatDeltaTenths(thisTenths, lastTenths)}
          </Text>
        ) : null}
      </HStack>
    );

  return (
    <Stack gap="1">
      {volumeLine}
      {bar}
      {e1rmLine}
      <Text fontSize="13px" color="fg.muted">
        {last === null
          ? copy.noHistory
          : copy.lastLine(formatSessionDate(last.session.localDate), last.figures.workingCount)}
      </Text>
      {data.loadType === 'bodyweight' ? (
        <>
          <HStack justify="space-between" gap="2">
            <Text fontSize="13px" color="fg.muted" minW="0">
              {data.bodyweight.known && data.bodyweight.measuredAt !== null
                ? bodyweightCopy.card.line(
                    formatKg(data.bodyweight.weightCentikg),
                    formatEntryDate(data.bodyweight.measuredAt),
                  )
                : bodyweightCopy.card.notSet}
            </Text>
            <Button
              type="button"
              variant="ghost"
              minH="12"
              px="3"
              flexShrink="0"
              fontSize="16px"
              fontWeight="semibold"
              color="fg"
              aria-label={
                data.bodyweight.known ? bodyweightCopy.updateLabel : bodyweightCopy.enterLabel
              }
              onClick={() => setSheetOpen(true)}
            >
              {data.bodyweight.known ? bodyweightCopy.update : bodyweightCopy.enter}
            </Button>
          </HStack>
          <BodyweightSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            latestCentikg={data.bodyweight.known ? data.bodyweight.weightCentikg : null}
          />
        </>
      ) : null}
    </Stack>
  );
}

import { Box, Flex, HStack, Stack, Text } from '@chakra-ui/react';
import type { SessionView } from '../../db/sessionRepo';
import { remainderDisplay, wholeKg } from '../../domain/stats/volume';
import { formatSessionDate, formatVolumeKg, volumeCopy } from '../copy/volume';
import { useSessionComparison } from '../hooks/useSessionComparison';
import { VolumeBar } from './VolumeBar';

/**
 * The session volume card in /session's reserved slot (SESS-05): this session's working volume
 * against the newest finished session with the same label, with the kg still to go or the surplus.
 * Passing last time changes only numbers: no colour, animation or praise. It renders nothing until
 * the live query has answered, so the no-baseline sentence never flashes before the baseline loads.
 */
export function SessionVolumeCard({ view }: { view: SessionView }) {
  const comparison = useSessionComparison(view);
  if (comparison === 'loading') return null;

  const copy = volumeCopy.session;
  const surface = {
    as: 'section' as const,
    'aria-label': copy.region,
    bg: 'bg.panel',
    borderRadius: '2xl',
    p: '4',
    gap: '2',
  };

  if (comparison.kind === 'error') {
    return (
      <Stack {...surface}>
        <Text fontSize="13px" color="fg.muted" role="alert">
          {copy.error}
        </Text>
      </Stack>
    );
  }

  const { currentCentikg, baseline, bodyweightMissing } = comparison;
  const current = formatVolumeKg(wholeKg(currentCentikg));
  // Never a silent zero: bodyweight sets without a bodyweight entry count added load only.
  const bodyweightLine = bodyweightMissing ? (
    <Text fontSize="13px" color="fg.muted">
      {copy.bodyweightMissing}
    </Text>
  ) : null;

  if (baseline === null) {
    return (
      <Stack {...surface}>
        <Text
          fontSize="13px"
          fontWeight="semibold"
          letterSpacing="0.08em"
          textTransform="uppercase"
        >
          {copy.noBaselineHeading}
        </Text>
        <Text fontFamily="heading" fontSize="34px" fontWeight="semibold" lineHeight="1.1">
          {copy.currentKg(current)}
        </Text>
        <Text fontSize="13px" color="fg.muted">
          {view.session.labelKey === ''
            ? copy.noBaselineUnlabeled
            : copy.noBaseline(view.session.label)}
        </Text>
        {bodyweightLine}
      </Stack>
    );
  }

  const label = baseline.session.label;
  const remainder = remainderDisplay(baseline.totalCentikg, currentCentikg);
  const remainderKg = formatVolumeKg(remainder.kg);
  const remainderText =
    remainder.kind === 'to-go' ? copy.toGo(remainderKg) : copy.over(remainderKg);
  const remainderName =
    remainder.kind === 'to-go' ? copy.toGoLabel(remainderKg) : copy.overLabel(remainderKg, label);

  return (
    <Stack {...surface}>
      <Flex align="baseline" gap="2">
        <Text
          flex="1"
          minW="0"
          fontSize="13px"
          fontWeight="semibold"
          letterSpacing="0.08em"
          textTransform="uppercase"
          lineClamp="1"
        >
          {copy.heading(label)}
        </Text>
        <Text fontSize="13px" color="fg.muted" flexShrink="0" whiteSpace="nowrap">
          {formatSessionDate(baseline.session.localDate)}
        </Text>
      </Flex>
      <HStack flexWrap="wrap" align="baseline" columnGap="2" rowGap="1">
        <Text fontFamily="heading" fontSize="34px" fontWeight="semibold" lineHeight="1.1">
          {current}
        </Text>
        <Text fontSize="16px" color="fg.muted">
          {copy.lastTotal(formatVolumeKg(wholeKg(baseline.totalCentikg)))}
        </Text>
        <Box ml="auto" fontSize="16px" fontWeight="semibold" aria-label={remainderName}>
          {remainderText}
        </Box>
      </HStack>
      {baseline.totalCentikg > 0 ? (
        <VolumeBar lastCentikg={baseline.totalCentikg} currentCentikg={currentCentikg} size="lg" />
      ) : null}
      {bodyweightLine}
    </Stack>
  );
}

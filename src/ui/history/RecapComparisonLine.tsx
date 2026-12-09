import { chakra, HStack, Text } from '@chakra-ui/react';
import { Link as RouterLink } from 'wouter';
import type { RecapComparison } from '../../domain/recap/sessionRecap';
import { ChevronRightIcon } from '../components/icons';
import { recapCopy } from '../copy/recap';
import { formatSessionDate } from '../copy/volume';

// The wouter link keeps hash routing; chakra() lets it take style props.
const ComparisonLink = chakra(RouterLink);

/** One signed delta: nowrap so the sign never splits from its number (D-05), never coloured. */
function Delta({ children }: { children: string }) {
  return (
    <chakra.span whiteSpace="nowrap" fontWeight="semibold" color="fg">
      {children}
    </chakra.span>
  );
}

/**
 * The summary card's comparison line: '+430 kg · +2 sets · −3 min vs Push · 1 Dec'. The whole row is
 * a link that pushes the baseline session's recap (D-01), so Back returns to this recap. Deltas are
 * neutral: no colour by sign (D-05).
 */
export function RecapComparisonLine({
  comparison,
}: {
  comparison: Extract<RecapComparison, { kind: 'baseline' }>;
}) {
  const { baselineId, label, localDate, volumeDiffKg, setsDiff, minutesDiff } = comparison;
  const date = formatSessionDate(localDate);
  const separator = <chakra.span color="fg.muted">{recapCopy.comparison.separator}</chakra.span>;
  return (
    <ComparisonLink
      href={`/history/${baselineId}`}
      aria-label={recapCopy.comparison.linkLabel(label, date)}
      display="block"
      minH="12"
      borderRadius="md"
      color="fg"
      textDecoration="none"
      _hover={{ textDecoration: 'none' }}
      _active={{ bg: 'bg.muted' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' }}
    >
      <HStack gap="2" align="center" minH="12">
        <Text flex="1" minW="0" fontSize="13px" fontWeight="normal" color="fg.muted">
          <Delta>{recapCopy.comparison.volume(volumeDiffKg)}</Delta>
          {separator}
          <Delta>{recapCopy.comparison.sets(setsDiff)}</Delta>
          {separator}
          <Delta>{recapCopy.comparison.minutes(minutesDiff)}</Delta>
          {recapCopy.comparison.vs(label, date)}
        </Text>
        <ChevronRightIcon color="fg.subtle" />
      </HStack>
    </ComparisonLink>
  );
}

import { Box, Flex, Text } from '@chakra-ui/react';
import { formatMmSs } from '../../domain/session/restTimer';
import { restCopy } from '../copy/rest';
import type { RestTimerState } from '../hooks/useRestTimer';
import { insetBottom } from '../theme/insets';

/**
 * The rest bar pinned below the /session scroller: label over a m:ss countdown. It renders only
 * while a rest runs or within ten minutes after it ended.
 */
export function RestBar({ state }: { state: RestTimerState }) {
  const { phase } = state;
  if (phase.kind === 'hidden') return null;
  const running = phase.kind === 'running';
  const time = running
    ? formatMmSs(phase.displaySeconds)
    : restCopy.over(formatMmSs(phase.overSeconds));

  return (
    <Box
      as="section"
      aria-label={restCopy.region}
      flexShrink="0"
      w="full"
      bg="bg.panel"
      borderTopWidth="1px"
      borderColor="border"
      px="4"
      pt="2"
      pb={`calc(${insetBottom} + 8px)`}
    >
      <Flex align="center" gap="2" h="56px">
        <Box flex="1" minW="0">
          <Text fontSize="13px" color="fg.muted">
            {running ? restCopy.label : restCopy.overLabel}
          </Text>
          <Text
            role="timer"
            fontFamily="heading"
            fontSize="34px"
            fontWeight="semibold"
            lineHeight="1"
            color="fg"
          >
            {time}
          </Text>
        </Box>
      </Flex>
    </Box>
  );
}

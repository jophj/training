import { Box, Flex, Text } from '@chakra-ui/react';
import { formatMmSs } from '../../domain/session/restTimer';
import { restCopy } from '../copy/rest';
import type { RestTimerState } from '../hooks/useRestTimer';
import { insetBottom } from '../theme/insets';

/**
 * The rest bar pinned below the /session scroller: the label over a stopwatch that counts up from
 * the last logged set. It has no controls and no end; logging the next set restarts it at 0:00 and
 * Finish or Discard removes it. It renders nothing without a rest for this session.
 */
export function RestBar({ state }: { state: RestTimerState }) {
  const { phase, row } = state;
  if (phase.kind === 'hidden' || row === null) return null;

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
            {restCopy.label}
          </Text>
          <Text
            role="timer"
            fontFamily="heading"
            fontSize="34px"
            fontWeight="semibold"
            lineHeight="1"
            color="fg"
          >
            {formatMmSs(phase.elapsedSeconds)}
          </Text>
        </Box>
      </Flex>
    </Box>
  );
}

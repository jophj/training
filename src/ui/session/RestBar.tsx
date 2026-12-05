import { Box, Flex, Text } from '@chakra-ui/react';
import { formatMmSs } from '../../domain/session/restTimer';
import { formatSessionClock, sessionDurationSeconds } from '../../domain/session/sessionClock';
import { restCopy, sessionTimerCopy } from '../copy/rest';
import { type RestTimerState, useAlignedNow } from '../hooks/useRestTimer';
import { insetBottom } from '../theme/insets';

/**
 * The session clock: elapsed time since the session started, derived from the stored start and the
 * clock. It is its own component so its once-per-second repaint re-renders only the clock.
 */
function SessionClock({ startedAt }: { startedAt: number }) {
  const now = useAlignedNow(startedAt);
  return (
    <Box as="section" aria-label={sessionTimerCopy.region} ms="auto" textAlign="end">
      <Text fontSize="13px" color="fg.muted">
        {sessionTimerCopy.label}
      </Text>
      <Text
        role="timer"
        fontFamily="heading"
        fontSize="34px"
        fontWeight="semibold"
        lineHeight="1"
        color="fg"
      >
        {formatSessionClock(sessionDurationSeconds(startedAt, now))}
      </Text>
    </Box>
  );
}

/**
 * The bottom bar of /session. The rest stopwatch is on the left once a set is logged (it counts up
 * from the last logged set; logging the next one restarts it at 0:00). The session clock is on the
 * right for the whole session. Both are derived from stored start times and the clock, and neither
 * has controls.
 */
export function RestBar({
  state,
  sessionStartedAt,
}: {
  state: RestTimerState;
  sessionStartedAt: number;
}) {
  const { phase, row } = state;
  const showRest = phase.kind !== 'hidden' && row !== null;

  return (
    <Box
      flexShrink="0"
      w="full"
      bg="bg.panel"
      borderTopWidth="1px"
      borderColor="border"
      px="4"
      pt="2"
      pb={`calc(${insetBottom} + 8px)`}
    >
      <Flex align="center" gap="4" h="56px">
        {showRest ? (
          <Box as="section" aria-label={restCopy.region} flex="1" minW="0">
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
        ) : null}
        <SessionClock startedAt={sessionStartedAt} />
      </Flex>
    </Box>
  );
}

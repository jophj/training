import { Card, Text } from '@chakra-ui/react';
import type { SessionRecap } from '../../domain/recap/sessionRecap';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { SessionStats } from './SessionStats';

/**
 * The summary card of the recap: the three session figures, then the workout the session started
 * from. The comparison line, the average RIR row and the bodyweight note join between the two.
 */
export function RecapSummary({
  recap,
  workoutName,
}: {
  recap: SessionRecap;
  workoutName: string | null;
}) {
  return (
    <Card.Root
      as="section"
      aria-label={sessionCopy.displayLabel(recap.session.label)}
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="0"
    >
      <Card.Body p="4" gap="4">
        <SessionStats figures={recap.figures} />
        {workoutName === null ? null : (
          <Text fontSize="13px" color="fg.muted">
            {historyCopy.detail.fromWorkout(workoutName)}
          </Text>
        )}
      </Card.Body>
    </Card.Root>
  );
}

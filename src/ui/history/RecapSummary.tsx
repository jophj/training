import { Card, Text } from '@chakra-ui/react';
import type { SessionRecap } from '../../domain/recap/sessionRecap';
import { historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { RecapComparisonLine } from './RecapComparisonLine';
import { SessionStats } from './SessionStats';

/**
 * The summary card of the recap: the three session figures, the comparison with the session before
 * it (a link, 'First {label} session', or nothing for an unlabeled session), then the workout the
 * session started from. The average RIR row and the bodyweight note join between the two.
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
        {recap.comparison.kind === 'baseline' ? (
          <RecapComparisonLine comparison={recap.comparison} />
        ) : recap.comparison.kind === 'first' ? (
          <Text fontSize="13px" color="fg.muted">
            {recapCopy.comparison.first(recap.comparison.label)}
          </Text>
        ) : null}
        {workoutName === null ? null : (
          <Text fontSize="13px" color="fg.muted">
            {historyCopy.detail.fromWorkout(workoutName)}
          </Text>
        )}
      </Card.Body>
    </Card.Root>
  );
}

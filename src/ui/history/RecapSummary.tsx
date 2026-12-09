import { Card, HStack, Text } from '@chakra-ui/react';
import type { SessionRecap } from '../../domain/recap/sessionRecap';
import { formatTenths } from '../../domain/stats/e1rm';
import { historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { volumeCopy } from '../copy/volume';
import { RecapComparisonLine } from './RecapComparisonLine';
import { SessionStats } from './SessionStats';

/** The session's mean RIR and the baseline session's: one named group, no value coloured (D-05). */
function AverageRirRow({ value, was }: { value: string; was: string }) {
  return (
    <HStack
      role="group"
      aria-label={recapCopy.avgRir.rowLabel(value, was)}
      justify="space-between"
      align="baseline"
      gap="2"
    >
      <Text aria-hidden="true" fontSize="16px" color="fg">
        {recapCopy.avgRir.name}
      </Text>
      <Text as="span" aria-hidden="true" color="fg">
        <Text as="span" fontSize="16px" fontWeight="semibold" fontFamily="heading">
          {value}
        </Text>
        {was === '' ? null : (
          <Text as="span" fontSize="13px" color="fg.muted" whiteSpace="nowrap" ms="1">
            {recapCopy.avgRir.was(was)}
          </Text>
        )}
      </Text>
    </HStack>
  );
}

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
        {recap.meanRirTenths === null ? null : (
          <AverageRirRow
            value={formatTenths(recap.meanRirTenths)}
            was={
              recap.baselineMeanRirTenths === null ? '' : formatTenths(recap.baselineMeanRirTenths)
            }
          />
        )}
        {recap.bodyweightMissing ? (
          <Text fontSize="13px" color="fg.muted">
            {volumeCopy.session.bodyweightMissing}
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

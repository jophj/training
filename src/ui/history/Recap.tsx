import { Heading, HStack, Stack, Text } from '@chakra-ui/react';
import { useId, useMemo } from 'react';
import type { SessionDetailData } from '../../db/historyRepo';
import { sessionMuscleRows } from '../../domain/recap/muscleSession';
import type { SessionRecap } from '../../domain/recap/sessionRecap';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { RecapExerciseCard } from './RecapExerciseCard';
import { RecapMuscleCard } from './RecapMuscleCard';
import { RecapSummary } from './RecapSummary';

/**
 * The read-only recap of a finished session: the summary card, then the Exercises section with one
 * card per exercise that has sets, in session card order. Both props come from one live query.
 */
export function Recap({ detail, recap }: { detail: SessionDetailData; recap: SessionRecap }) {
  const headingId = useId();
  const muscleRows = useMemo(
    () =>
      sessionMuscleRows(
        recap.exercises.map((entry) => entry.card),
        recap.hardSetMaxRirHalves,
      ),
    [recap],
  );
  return (
    <>
      <RecapSummary recap={recap} workoutName={detail.workoutName} />
      {muscleRows.length > 0 ? (
        <RecapMuscleCard rows={muscleRows} maxRirHalves={recap.hardSetMaxRirHalves} />
      ) : null}
      {recap.exercises.length === 0 ? (
        <Text fontSize="13px" color="fg.muted">
          {sessionCopy.card.empty}
        </Text>
      ) : (
        <Stack as="section" gap="2" aria-labelledby={headingId}>
          <HStack justify="space-between" align="baseline">
            <Heading as="h2" id={headingId} fontSize="16px" fontWeight="semibold">
              {recapCopy.exercises.heading}
            </Heading>
            <Text fontSize="13px" color="fg.muted">
              {recapCopy.exercises.count(recap.exercises.length)}
            </Text>
          </HStack>
          <Stack gap="2">
            {recap.exercises.map((exercise) => (
              <RecapExerciseCard key={exercise.card.sessionExercise.id} exercise={exercise} />
            ))}
          </Stack>
        </Stack>
      )}
    </>
  );
}

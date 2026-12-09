import { Card, chakra, Heading, HStack, Stack } from '@chakra-ui/react';
import { useId } from 'react';
import { Link as RouterLink } from 'wouter';
import type { RecapExercise } from '../../domain/recap/sessionRecap';
import { ChevronRightIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { statsCopy } from '../copy/stats';
import { exerciseHistoryPath } from '../stats/routes';
import { HistorySetGridHeader } from './HistorySetRow';
import { RecapSetRow } from './RecapSetRow';

// The wouter link keeps hash routing; chakra() lets it take style props.
const HeaderLink = chakra(RouterLink);

/**
 * One exercise of the recap: its name (a link to the exercise's history, D-11) over the set grid.
 * The link is absent when the exercise row is missing. Read-only.
 */
export function RecapExerciseCard({ exercise }: { exercise: RecapExercise }) {
  const nameId = useId();
  const { card, loadType } = exercise;
  const name = card.exercise?.name;
  return (
    <Card.Root
      as="section"
      aria-labelledby={nameId}
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="0"
    >
      <Card.Body p="4" gap="2">
        {name === undefined ? (
          <Heading
            as="h3"
            id={nameId}
            fontFamily="heading"
            fontSize="20px"
            fontWeight="semibold"
            lineClamp="2"
            minH="12"
            display="flex"
            alignItems="center"
          >
            {sessionCopy.card.unknownExercise}
          </Heading>
        ) : (
          <HeaderLink
            href={exerciseHistoryPath(card.sessionExercise.exerciseId)}
            aria-label={statsCopy.e1rm.openHistory(name)}
            color="fg"
            minH="12"
            borderRadius="md"
            textDecoration="none"
            display="block"
            _hover={{ textDecoration: 'none' }}
            _active={{ bg: 'bg.muted' }}
            _focusVisible={{
              outline: '2px solid',
              outlineColor: 'accent.solid',
              outlineOffset: '2px',
            }}
          >
            <HStack gap="2" align="center" minH="12">
              <Heading
                as="h3"
                id={nameId}
                flex="1"
                minW="0"
                fontFamily="heading"
                fontSize="20px"
                fontWeight="semibold"
                lineClamp="2"
              >
                {name}
              </Heading>
              <ChevronRightIcon color="fg.subtle" />
            </HStack>
          </HeaderLink>
        )}
        <Stack gap="0">
          <HistorySetGridHeader />
          {card.sets.map((set, position) => (
            <RecapSetRow key={set.id} set={set} number={position + 1} loadType={loadType} />
          ))}
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}

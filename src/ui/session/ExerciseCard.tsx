import { Box, chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react';
import type { SessionCard } from '../../db/sessionRepo';
import { sessionCopy } from '../copy/session';

export interface ExerciseCardProps {
  card: SessionCard;
  expanded: boolean;
  onExpand: () => void;
}

/** The exercise's name, or a neutral placeholder when its row is missing. */
function cardName(card: SessionCard): string {
  return card.exercise?.name ?? sessionCopy.card.unknownExercise;
}

/**
 * One exercise in the live session. Expanded: the name over the card body (the set grid and Log
 * button arrive in 02-06). Collapsed: the whole card is one button showing the name and set count.
 */
export function ExerciseCard({ card, expanded, onExpand }: ExerciseCardProps) {
  const name = cardName(card);

  if (!expanded) {
    return (
      <chakra.button
        type="button"
        aria-expanded="false"
        onClick={onExpand}
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        gap="3"
        w="full"
        minH="16"
        p="4"
        bg="bg.panel"
        borderRadius="2xl"
        textAlign="left"
        cursor="pointer"
        touchAction="manipulation"
      >
        <Text fontSize="16px" fontWeight="semibold" minW="0" flex="1" lineClamp="1">
          {name}
        </Text>
        <Text fontSize="13px" color="fg.muted" flexShrink="0">
          {sessionCopy.card.collapsedMeta(card.sets.length)}
        </Text>
      </chakra.button>
    );
  }

  return (
    <Stack
      gap="4"
      p="4"
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="1px"
      borderColor="accent.border"
    >
      <Flex align="start" gap="2">
        <Heading
          as="h2"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          lineHeight="1.2"
          lineClamp="2"
          flex="1"
          minW="0"
        >
          {name}
        </Heading>
        {/* Right-side slot: 02-10 adds the Swap and Remove icon buttons. */}
      </Flex>
      {/* Reserved slot between the name row and the set grid for Phase 3 volume lines (LOG-04). */}
      {card.sets.length === 0 ? (
        <Box>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.card.empty}
          </Text>
        </Box>
      ) : null}
    </Stack>
  );
}

import {
  Box,
  Button,
  chakra,
  Flex,
  Heading,
  IconButton,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useRef, useState } from 'react';
import type { SessionCard } from '../../db/sessionRepo';
import { nextSetIndex } from '../../domain/session/sets';
import { formatKg, formatRir } from '../../domain/units';
import { SwapIcon, TrashIcon } from '../components/icons';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { useExerciseComparison } from '../hooks/useExerciseComparison';
import { insetBottom } from '../theme/insets';
import { ExerciseComparison } from './ExerciseComparison';
import { LogSetSheet } from './LogSetSheet';
import { SetGridHeader, SetRow } from './SetRow';

export interface ExerciseCardProps {
  card: SessionCard;
  expanded: boolean;
  onExpand: () => void;
  /** Swap the exercise; given only to cards the caller may swap, and rendered only with zero sets. */
  onSwap?: () => void;
  onRemove: () => void;
}

/** The exercise's name, or a neutral placeholder when its row is missing. */
function cardName(card: SessionCard): string {
  return card.exercise?.name ?? sessionCopy.card.unknownExercise;
}

/**
 * One exercise in the live session. Expanded: the name, the set grid and the sticky Log set button
 * that opens the Log sheet. Collapsed: the whole card is one button showing the name and set count.
 */
export function ExerciseCard({ card, expanded, onExpand, onSwap, onRemove }: ExerciseCardProps) {
  const name = cardName(card);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const logButton = useRef<HTMLButtonElement>(null);
  const comparison = useExerciseComparison(card);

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
        {onSwap && card.sets.length === 0 ? (
          <IconButton
            variant="ghost"
            boxSize="12"
            borderRadius="full"
            flexShrink="0"
            aria-label={sessionCopy.card.swap}
            onClick={onSwap}
          >
            <SwapIcon />
          </IconButton>
        ) : null}
        <IconButton
          variant="ghost"
          boxSize="12"
          borderRadius="full"
          flexShrink="0"
          color="fg.muted"
          aria-label={sessionCopy.card.remove}
          onClick={onRemove}
        >
          <TrashIcon />
        </IconButton>
      </Flex>
      {comparison !== 'loading' && comparison.kind === 'ready' ? (
        <ExerciseComparison data={comparison} />
      ) : null}
      {card.sets.length === 0 ? (
        <Box>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.card.empty}
          </Text>
        </Box>
      ) : (
        <Stack gap="1">
          <SetGridHeader />
          <Stack as="ul" listStyleType="none" gap="0" p="0" m="0">
            {card.sets.map((entry) => (
              <SetRow key={entry.id} set={entry} />
            ))}
          </Stack>
        </Stack>
      )}
      <Button
        ref={logButton}
        colorPalette="accent"
        h="14"
        w="full"
        position="sticky"
        bottom={`calc(${insetBottom} + 16px)`}
        onClick={() => setSheetOpen(true)}
      >
        {sessionCopy.card.logSet(nextSetIndex(card.sets) + 1)}
      </Button>
      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      <LogSetSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        card={card}
        onLogged={(entry) =>
          setAnnouncement(
            loggingCopy.logged(
              entry.index + 1,
              formatKg(entry.weightCentikg),
              entry.reps,
              formatRir(entry.rirHalves),
            ),
          )
        }
        returnFocusTo={() => logButton.current}
      />
    </Stack>
  );
}

import { Box, Heading, Stack, Text } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { wholeKg } from '../../domain/stats/volume';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatVolumeKg } from '../copy/volume';
import { HistorySetGridHeader, HistorySetRow } from './HistorySetRow';

export interface HistoryExerciseCardProps {
  card: SessionCard;
  /** Working-set count and volume of this card. */
  figures: { workingSets: number; volumeCentikg: number };
  onEditSet: (card: SessionCard, set: SetEntry) => void;
  onAddSet: (card: SessionCard) => void;
  /** Further menu items, rendered after 'Add set' (exercise-level edits). */
  menuExtras?: (close: () => void) => ReactNode;
}

/**
 * One exercise of a past session. Every card shows its sets: nothing is expanded or collapsed.
 * Tapping a set row edits it.
 */
export function HistoryExerciseCard({ card, figures, onEditSet }: HistoryExerciseCardProps) {
  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  const volume = formatVolumeKg(wholeKg(figures.volumeCentikg));

  return (
    <Stack gap="2" p="4" bg="bg.panel" borderRadius="2xl">
      <Heading
        as="h2"
        fontFamily="heading"
        fontSize="20px"
        fontWeight="semibold"
        lineHeight="1.2"
        lineClamp="2"
        minW="0"
      >
        {name}
      </Heading>
      <Text fontSize="13px" color="fg.muted">
        {historyCopy.detail.cardMeta(figures.workingSets, volume)}
      </Text>
      {card.sets.length === 0 ? (
        <Box>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.card.empty}
          </Text>
        </Box>
      ) : (
        <Stack gap="1">
          <HistorySetGridHeader />
          <Stack as="ul" listStyleType="none" gap="0" p="0" m="0">
            {card.sets.map((entry, position) => (
              <li key={entry.id}>
                <HistorySetRow
                  set={entry}
                  number={position + 1}
                  loadType={loadType}
                  onOpen={(set) => onEditSet(card, set)}
                />
              </li>
            ))}
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}

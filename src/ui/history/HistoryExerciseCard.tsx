import { Box, Flex, Heading, IconButton, Menu, Portal, Stack, Text } from '@chakra-ui/react';
import { type ReactNode, useState } from 'react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { wholeKg } from '../../domain/stats/volume';
import { MoreIcon } from '../components/icons';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatVolumeKg } from '../copy/volume';
import { useBackClose } from '../hooks/useBackClose';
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
 * Tapping a set row edits it; the card menu adds a set.
 */
export function HistoryExerciseCard({
  card,
  figures,
  onEditSet,
  onAddSet,
  menuExtras,
}: HistoryExerciseCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  useBackClose(menuOpen, () => setMenuOpen(false));
  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  const volume = formatVolumeKg(wholeKg(figures.volumeCentikg));

  return (
    <Stack gap="2" p="4" bg="bg.panel" borderRadius="2xl">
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
          pt="3"
        >
          {name}
        </Heading>
        <Menu.Root
          open={menuOpen}
          onOpenChange={(details) => setMenuOpen(details.open)}
          positioning={{ placement: 'bottom-end' }}
        >
          <Menu.Trigger asChild>
            <IconButton
              type="button"
              variant="ghost"
              boxSize="12"
              borderRadius="full"
              flexShrink="0"
              color="fg.muted"
              aria-label={historyCopy.detail.cardMenu}
            >
              <MoreIcon />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                <Menu.Item
                  value="add-set"
                  minH="12"
                  px="4"
                  fontSize="16px"
                  fontWeight="semibold"
                  cursor="pointer"
                  onSelect={() => {
                    setMenuOpen(false);
                    onAddSet(card);
                  }}
                >
                  {historyCopy.detail.addSet}
                </Menu.Item>
                {menuExtras ? menuExtras(() => setMenuOpen(false)) : null}
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Flex>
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

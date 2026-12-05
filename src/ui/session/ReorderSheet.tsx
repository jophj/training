import { Button, Drawer, Flex, Heading, IconButton, Portal, Stack, Text } from '@chakra-ui/react';
import { reorderSessionExercises } from '../../app/commands/reorderSessionExercises';
import { db } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { moveItem } from '../../domain/lists';
import { ArrowDownIcon, ArrowUpIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom } from '../theme/insets';

export interface ReorderSheetProps {
  open: boolean;
  /** The live session; rows follow its stored card order. */
  view: SessionView;
  onClose: () => void;
}

/**
 * The live-session reorder sheet: one row per card in stored order with Move up and Move down.
 * Each tap writes the new order at once through `reorderSessionExercises`; the rows follow the live
 * view. Done, Android Back and the backdrop close it.
 */
export function ReorderSheet({ open, view, onClose }: ReorderSheetProps) {
  useBackClose(open, onClose);

  async function move(index: number, direction: 'up' | 'down') {
    const ids = view.cards.map((card) => card.sessionExercise.id);
    const next = moveItem(ids, index, direction);
    if (next === ids) return;
    await reorderSessionExercises(db, view.session.id, next);
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content
            bg="bg.panel"
            h="auto"
            maxH="85dvh"
            display="flex"
            flexDirection="column"
            borderTopRadius="24px"
          >
            <Drawer.Header p="0" px="4" pt="5" flexShrink="0">
              <Stack gap="1" w="full">
                <Drawer.Title asChild>
                  <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
                    {sessionCopy.reorder.title}
                  </Heading>
                </Drawer.Title>
              </Stack>
            </Drawer.Header>

            <Drawer.Body p="0" px="4" pt="4" flex="1" minH="0" overflowY="auto">
              <Stack gap="2">
                {view.cards.map((card, index) => {
                  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
                  return (
                    <Flex
                      key={card.sessionExercise.id}
                      bg="bg.muted"
                      borderRadius="2xl"
                      pl="4"
                      pr="1"
                      py="2"
                      minH="16"
                      align="center"
                      gap="2"
                    >
                      <Stack gap="1" flex="1" minW="0">
                        <Text fontSize="16px" fontWeight="semibold" truncate>
                          {name}
                        </Text>
                        <Text fontSize="13px" color="fg.muted" truncate>
                          {sessionCopy.card.collapsedMeta(card.sets.length)}
                        </Text>
                      </Stack>
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="fg.muted"
                        boxSize="12"
                        borderRadius="full"
                        flexShrink="0"
                        aria-label={sessionCopy.reorder.moveUp(name)}
                        disabled={index === 0}
                        onClick={() => void move(index, 'up')}
                      >
                        <ArrowUpIcon />
                      </IconButton>
                      <IconButton
                        type="button"
                        variant="ghost"
                        color="fg.muted"
                        boxSize="12"
                        borderRadius="full"
                        flexShrink="0"
                        aria-label={sessionCopy.reorder.moveDown(name)}
                        disabled={index === view.cards.length - 1}
                        onClick={() => void move(index, 'down')}
                      >
                        <ArrowDownIcon />
                      </IconButton>
                    </Flex>
                  );
                })}
              </Stack>
            </Drawer.Body>

            <Drawer.Footer
              p="0"
              px="4"
              pt="3"
              pb={`max(${insetBottom}, 24px)`}
              flexShrink="0"
              display="block"
            >
              <Button
                type="button"
                colorPalette="gray"
                variant="subtle"
                h="14"
                w="full"
                onClick={onClose}
              >
                {sessionCopy.reorder.done}
              </Button>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

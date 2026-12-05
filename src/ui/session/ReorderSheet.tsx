import {
  Button,
  Drawer,
  Flex,
  Heading,
  IconButton,
  Portal,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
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

/** The longest the buttons stay locked waiting for the live view to show a stored move. */
const SETTLE_MS = 2000;

type Direction = 'up' | 'down';

/**
 * The live-session reorder sheet: one row per card in stored order with Move up and Move down.
 * Each tap writes the new order at once through `reorderSessionExercises`; the rows follow the live
 * view. Every move is derived from the latest view, and the buttons stay disabled from the tap
 * until the live view shows the stored order, so a double tap cannot apply a stale permutation.
 * After a move, focus stays on the same button of the moved row (the other arrow when that one has
 * become disabled) and a polite announcement names the new position. Done, Android Back and the
 * backdrop close the sheet.
 */
export function ReorderSheet({ open, view, onClose }: ReorderSheetProps) {
  useBackClose(open, onClose);

  const [writing, setWriting] = useState(false);
  // The card ids in the order a successful write stored, until the live view shows them.
  const [awaiting, setAwaiting] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  // The ref closes the gap between a tap and the next render (single-flight).
  const running = useRef(false);
  const mounted = useRef(true);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const signature = view.cards.map((card) => card.sessionExercise.id).join('|');
  const latest = useRef({ view, signature });
  latest.current = { view, signature };
  const busy = writing || awaiting !== null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A closed sheet starts clean the next time it opens.
  useEffect(() => {
    if (open) return;
    setFailed(false);
    setAnnouncement('');
    setAwaiting(null);
    setFocusKey(null);
  }, [open]);

  // The live view now shows the stored order: unlock the buttons.
  useEffect(() => {
    if (awaiting !== null && signature === awaiting) setAwaiting(null);
  }, [awaiting, signature]);

  // A live view that never shows the stored order must not lock the buttons for good.
  useEffect(() => {
    if (awaiting === null) return;
    const timer = setTimeout(() => setAwaiting(null), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [awaiting]);

  // Focus follows the moved row once the buttons are enabled again (a disabled one cannot focus).
  useEffect(() => {
    if (focusKey === null || busy) return;
    buttons.current.get(focusKey)?.focus();
    setFocusKey(null);
  }, [focusKey, busy]);

  async function move(id: string, direction: Direction) {
    if (running.current) return;
    const { view: current } = latest.current;
    const ids = current.cards.map((card) => card.sessionExercise.id);
    const index = ids.indexOf(id);
    const next = moveItem(ids, index, direction);
    if (index < 0 || next === ids) return;

    running.current = true;
    setWriting(true);
    setFailed(false);
    try {
      const outcome = await reorderSessionExercises(db, current.session.id, next);
      if (!mounted.current) return;
      if (outcome.kind === 'reordered') {
        const name = current.cards[index]?.exercise?.name ?? sessionCopy.card.unknownExercise;
        const position = next.indexOf(id);
        setAnnouncement(sessionCopy.reorder.moved(name, position + 1, next.length));
        // The button that became disabled hands focus to the other arrow.
        const edge = direction === 'up' ? position === 0 : position === next.length - 1;
        const focusDirection: Direction = edge ? (direction === 'up' ? 'down' : 'up') : direction;
        setFocusKey(`${id}:${focusDirection}`);
        const expected = next.join('|');
        if (expected !== latest.current.signature) setAwaiting(expected);
      } else if (outcome.kind !== 'unchanged') {
        setFailed(true);
      }
    } finally {
      running.current = false;
      if (mounted.current) setWriting(false);
    }
  }

  function register(key: string) {
    return (element: HTMLButtonElement | null) => {
      if (element) buttons.current.set(key, element);
      else buttons.current.delete(key);
    };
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
                {failed ? (
                  <Text role="alert" fontSize="13px" color="danger.fg">
                    {sessionCopy.reorder.failed}
                  </Text>
                ) : null}
              </Stack>
            </Drawer.Header>

            <Drawer.Body p="0" px="4" pt="4" flex="1" minH="0" overflowY="auto">
              <Stack gap="2">
                {view.cards.map((card, index) => {
                  const id = card.sessionExercise.id;
                  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
                  return (
                    <Flex
                      key={id}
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
                        ref={register(`${id}:up`)}
                        type="button"
                        variant="ghost"
                        color="fg.muted"
                        boxSize="12"
                        borderRadius="full"
                        flexShrink="0"
                        aria-label={sessionCopy.reorder.moveUp(name)}
                        disabled={busy || index === 0}
                        onClick={() => void move(id, 'up')}
                      >
                        <ArrowUpIcon />
                      </IconButton>
                      <IconButton
                        ref={register(`${id}:down`)}
                        type="button"
                        variant="ghost"
                        color="fg.muted"
                        boxSize="12"
                        borderRadius="full"
                        flexShrink="0"
                        aria-label={sessionCopy.reorder.moveDown(name)}
                        disabled={busy || index === view.cards.length - 1}
                        onClick={() => void move(id, 'down')}
                      >
                        <ArrowDownIcon />
                      </IconButton>
                    </Flex>
                  );
                })}
              </Stack>
            </Drawer.Body>

            <VisuallyHidden role="status" aria-live="polite">
              {announcement}
            </VisuallyHidden>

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

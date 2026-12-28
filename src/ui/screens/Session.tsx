import { Box, chakra, Flex, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Redirect } from 'wouter';
import {
  addSessionExercise,
  removeSessionExercise,
  swapSessionExercise,
} from '../../app/commands/sessionExercises';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionCard, type SessionView } from '../../db/sessionRepo';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PlusIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { useRestTimer } from '../hooks/useRestTimer';
import { ExerciseCard } from '../session/ExerciseCard';
import { ExerciseSearchSheet } from '../session/ExerciseSearchSheet';
import { RestBar } from '../session/RestBar';
import { SessionHeader } from '../session/SessionHeader';
import { SessionVolumeCard } from '../session/SessionVolumeCard';

const LOADING = 'loading' as const;

// The bottom bar always shows during a session, so the scroller ends 16px above it and the sticky
// Log button follows through --session-sticky-bottom (the card keeps a fallback it no longer uses).
const ROOT_STYLE = { '--session-sticky-bottom': '16px' } as CSSProperties;

// On a short screen (a phone in landscape) the header, the volume card and the bottom bar would
// leave the list less height than the sticky Log button needs, so the volume card scrolls away with
// the list there. Taller screens keep it in place.
const SHORT_SCREEN_SCROLL = {
  '@media (max-height: 500px)': {
    display: 'block',
    overflowY: 'auto',
    '& > main': { overflowY: 'visible' },
  },
};

/**
 * The card that opens expanded: the one with the most recently logged set, else the lowest order
 * (the first exercise of a workout started from a saved one).
 */
function defaultExpandedId(cards: readonly SessionCard[]): string | undefined {
  let latest: SessionCard | undefined;
  let latestAt = -1;
  for (const card of cards) {
    for (const entry of card.sets) {
      if (entry.loggedAt > latestAt) {
        latestAt = entry.loggedAt;
        latest = card;
      }
    }
  }
  const fallback = cards.reduce<SessionCard | undefined>(
    (best, card) =>
      best === undefined || card.sessionExercise.order < best.sessionExercise.order ? card : best,
    undefined,
  );
  return (latest ?? fallback)?.sessionExercise.id;
}

function SessionBody({ view }: { view: SessionView }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const rest = useRestTimer(view.session.id);
  const cardElements = useRef(new Map<string, HTMLElement>());
  // The card to bring into view once its element exists (a just-added card renders a tick later).
  const scrollTarget = useRef<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  // The card being swapped; kept after the sheet closes so its name does not vanish mid-exit.
  const [swapCardId, setSwapCardId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  // The card the Remove dialog asks about; kept after the dialog closes for the same reason.
  const [removeTarget, setRemoveTarget] = useState<{
    id: string;
    name: string;
    sets: number;
  } | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  // Failure text for removing a card that has no sets (no dialog is open to carry it).
  const [quickRemoveError, setQuickRemoveError] = useState<string | null>(null);
  // The ref closes the gap between a tap and the next render (single-flight).
  const editing = useRef(false);
  const expandedId =
    chosenId !== null && view.cards.some((card) => card.sessionExercise.id === chosenId)
      ? chosenId
      : defaultExpandedId(view.cards);

  // Once a card is open it stays open: pin the default as the choice, so a later change of card
  // order (the reorder sheet) cannot move the expansion to another card.
  useEffect(() => {
    if (chosenId === null && expandedId !== undefined) setChosenId(expandedId);
  }, [chosenId, expandedId]);

  // Expanding a card brings it to the top of the scroller, instantly (never animated).
  useEffect(() => {
    const id = scrollTarget.current;
    if (id === null) return;
    const element = cardElements.current.get(id);
    if (!element) return;
    scrollTarget.current = null;
    element.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  });

  function expand(id: string) {
    scrollTarget.current = id;
    setChosenId(id);
  }

  function closeSearch() {
    setSearchOpen(false);
    setSearchError(null);
  }

  function openAdd() {
    setSwapCardId(null);
    setSearchError(null);
    setSearchOpen(true);
  }

  function openSwap(cardId: string) {
    setSwapCardId(cardId);
    setSearchError(null);
    setSearchOpen(true);
  }

  async function onSelectExercise(exerciseId: string) {
    if (editing.current) return;
    editing.current = true;
    setSearchError(null);
    try {
      if (swapCardId === null) {
        const outcome = await addSessionExercise(db, view.session.id, exerciseId);
        if (outcome.kind === 'added' || outcome.kind === 'already_in_session') {
          closeSearch();
          expand(outcome.sessionExerciseId);
        } else {
          setSearchError(sessionCopy.card.addFailed);
        }
        return;
      }
      const outcome = await swapSessionExercise(db, swapCardId, exerciseId);
      if (
        outcome.kind === 'swapped' ||
        outcome.kind === 'unchanged' ||
        outcome.kind === 'has_sets'
      ) {
        closeSearch();
      } else if (outcome.kind === 'already_in_session') {
        closeSearch();
        expand(outcome.sessionExerciseId);
      } else {
        setSearchError(sessionCopy.card.addFailed);
      }
    } finally {
      editing.current = false;
    }
  }

  /** Removes a card; true when it is gone (removed, or already gone). */
  async function removeCard(cardId: string): Promise<boolean> {
    if (editing.current) return false;
    editing.current = true;
    try {
      const outcome = await removeSessionExercise(db, cardId);
      if (outcome.kind === 'failed') return false;
      if (outcome.kind === 'removed' && cardId === expandedId) {
        // Open the card now at the removed card's position, else the last one.
        const remaining = view.cards.filter((card) => card.sessionExercise.id !== cardId);
        const index = view.cards.findIndex((card) => card.sessionExercise.id === cardId);
        const next = remaining[index] ?? remaining[remaining.length - 1];
        if (next) expand(next.sessionExercise.id);
        else setChosenId(null);
      }
      return true;
    } finally {
      editing.current = false;
    }
  }

  function onRemove(card: SessionCard) {
    // A card with no sets loses nothing, so it goes at once; with sets the user confirms first.
    if (card.sets.length === 0) {
      setQuickRemoveError(null);
      void removeCard(card.sessionExercise.id).then((gone) => {
        if (!gone) setQuickRemoveError(sessionCopy.card.removeFailed);
      });
      return;
    }
    setRemoveTarget({
      id: card.sessionExercise.id,
      name: card.exercise?.name ?? sessionCopy.card.unknownExercise,
      sets: card.sets.length,
    });
    setRemoveError(null);
    setRemoveOpen(true);
  }

  async function confirmRemove() {
    if (removeTarget === null) return;
    if (await removeCard(removeTarget.id)) {
      setRemoveOpen(false);
    } else {
      setRemoveError(sessionCopy.dialogs.failed);
    }
  }

  const swapCard =
    swapCardId === null
      ? undefined
      : view.cards.find((card) => card.sessionExercise.id === swapCardId);
  return (
    <Flex direction="column" h="100dvh" style={ROOT_STYLE}>
      <SessionHeader view={view} />
      {/* relative (here and on main): the visually hidden texts in the set rows are absolute. Without a
          positioned scroller they count toward the document height and the whole page scrolls. */}
      <Flex direction="column" flex="1" minH="0" position="relative" css={SHORT_SCREEN_SCROLL}>
        <Box px="4" pt="4" pb="2" flexShrink="0">
          <SessionVolumeCard view={view} />
        </Box>
        <Stack
          as="main"
          position="relative"
          flex="1"
          minH="0"
          overflowY="auto"
          px="4"
          pb="4"
          gap="2"
        >
          {view.cards.map((card) => {
            const id = card.sessionExercise.id;
            return (
              <Box
                key={id}
                ref={(element: HTMLDivElement | null) => {
                  if (element) cardElements.current.set(id, element);
                  else cardElements.current.delete(id);
                }}
              >
                <ExerciseCard
                  card={card}
                  expanded={id === expandedId}
                  onExpand={() => expand(id)}
                  onSwap={() => openSwap(id)}
                  onRemove={() => onRemove(card)}
                />
              </Box>
            );
          })}
          {quickRemoveError !== null ? (
            <Text fontSize="13px" color="danger.fg" role="alert">
              {quickRemoveError}
            </Text>
          ) : null}
          <chakra.button
            type="button"
            onClick={openAdd}
            display="flex"
            alignItems="center"
            justifyContent="center"
            gap="2"
            flexShrink="0"
            w="full"
            h="14"
            borderWidth="1px"
            borderStyle="dashed"
            borderColor="border.emphasized"
            borderRadius="2xl"
            fontSize="16px"
            fontWeight="semibold"
            cursor="pointer"
            touchAction="manipulation"
          >
            <PlusIcon />
            {sessionCopy.card.add}
          </chakra.button>
        </Stack>
      </Flex>
      <RestBar state={rest} sessionStartedAt={view.session.startedAt} />
      <ExerciseSearchSheet
        open={searchOpen}
        mode={swapCardId === null ? 'add' : 'swap'}
        replacingName={
          swapCard ? (swapCard.exercise?.name ?? sessionCopy.card.unknownExercise) : undefined
        }
        sessionExerciseIds={view.cards.map((card) => card.sessionExercise.exerciseId)}
        error={searchError}
        onSelect={(exerciseId) => void onSelectExercise(exerciseId)}
        onClose={closeSearch}
      />
      <ConfirmDialog
        open={removeOpen}
        title={sessionCopy.dialogs.remove.title(removeTarget?.name ?? '')}
        body={sessionCopy.dialogs.remove.body(removeTarget?.sets ?? 0)}
        cancelLabel={sessionCopy.dialogs.remove.keep}
        confirmLabel={sessionCopy.dialogs.remove.confirm}
        tone="danger"
        error={removeError}
        onConfirm={confirmRemove}
        onCancel={() => setRemoveOpen(false)}
      />
    </Flex>
  );
}

/** The live workout screen. Outside the tab shell: no bottom nav and no back arrow. */
export function Session() {
  const view = useLiveQuery(() => loadActiveSessionView(db), [], LOADING);

  if (view === LOADING) return null;
  if (view === null) return <Redirect to="/" replace />;
  return <SessionBody view={view} />;
}

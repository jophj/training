import { Box, chakra, Flex, Stack } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Redirect } from 'wouter';
import { addSessionExercise } from '../../app/commands/sessionExercises';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionCard, type SessionView } from '../../db/sessionRepo';
import { PlusIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { ExerciseCard } from '../session/ExerciseCard';
import { ExerciseSearchSheet } from '../session/ExerciseSearchSheet';
import { SessionHeader } from '../session/SessionHeader';
import { insetBottom } from '../theme/insets';

const LOADING = 'loading' as const;

/**
 * The card that opens expanded: the one with the most recently logged set, else the highest order.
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
      best === undefined || card.sessionExercise.order > best.sessionExercise.order ? card : best,
    undefined,
  );
  return (latest ?? fallback)?.sessionExercise.id;
}

function SessionBody({ view }: { view: SessionView }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const cardElements = useRef(new Map<string, HTMLElement>());
  // The card to bring into view once its element exists (a just-added card renders a tick later).
  const scrollTarget = useRef<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  // The ref closes the gap between a tap and the next render (single-flight).
  const adding = useRef(false);
  const expandedId =
    chosenId !== null && view.cards.some((card) => card.sessionExercise.id === chosenId)
      ? chosenId
      : defaultExpandedId(view.cards);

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

  async function onAdd(exerciseId: string) {
    if (adding.current) return;
    adding.current = true;
    setSearchError(null);
    try {
      const outcome = await addSessionExercise(db, view.session.id, exerciseId);
      if (outcome.kind === 'added' || outcome.kind === 'already_in_session') {
        closeSearch();
        expand(outcome.sessionExerciseId);
      } else {
        setSearchError(sessionCopy.card.addFailed);
      }
    } finally {
      adding.current = false;
    }
  }

  return (
    <Flex direction="column" h="100dvh">
      <SessionHeader view={view} />
      {/* Reserved 16px slot for the Phase 3 session volume bar (SESS-05). */}
      <Box h="4" flexShrink="0" aria-hidden="true" />
      <Stack
        as="main"
        flex="1"
        minH="0"
        overflowY="auto"
        px="4"
        pb={`calc(${insetBottom} + 16px)`}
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
              <ExerciseCard card={card} expanded={id === expandedId} onExpand={() => expand(id)} />
            </Box>
          );
        })}
        <chakra.button
          type="button"
          onClick={() => {
            setSearchError(null);
            setSearchOpen(true);
          }}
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
      <ExerciseSearchSheet
        open={searchOpen}
        mode="add"
        sessionExerciseIds={view.cards.map((card) => card.sessionExercise.exerciseId)}
        error={searchError}
        onSelect={(exerciseId) => void onAdd(exerciseId)}
        onClose={closeSearch}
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

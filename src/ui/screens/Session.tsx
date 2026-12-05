import { Box, Flex, Heading, Stack } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Redirect } from 'wouter';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionCard, type SessionView } from '../../db/sessionRepo';
import { ExerciseCard } from '../session/ExerciseCard';
import { insetBottom, insetTop } from '../theme/insets';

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
  const expandedId =
    chosenId !== null && view.cards.some((card) => card.sessionExercise.id === chosenId)
      ? chosenId
      : defaultExpandedId(view.cards);

  // Expanding a card brings it to the top of the scroller, instantly (never animated).
  useEffect(() => {
    if (chosenId === null) return;
    cardElements.current.get(chosenId)?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }, [chosenId]);

  return (
    <Flex direction="column" h="100dvh">
      <Flex as="header" align="center" gap="3" px="4" pt={insetTop} pb="2">
        <Heading
          as="h1"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          lineHeight="1.2"
          lineClamp="1"
          flex="1"
          minW="0"
        >
          {view.session.label}
        </Heading>
        {/* Right-side slot: 02-07 adds Finish session and the session menu. */}
      </Flex>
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
              <ExerciseCard
                card={card}
                expanded={id === expandedId}
                onExpand={() => setChosenId(id)}
              />
            </Box>
          );
        })}
      </Stack>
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

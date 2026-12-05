import { Box, Button, Link, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { startSession } from '../../app/commands/startSession';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionView } from '../../db/sessionRepo';
import { elapsedMinutes } from '../../domain/session/lifecycle';
import { PlusIcon } from '../components/icons';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { sessionCopy } from '../copy/session';
import { shellCopy } from '../copy/shell';
import { LastSessionCard } from '../history/LastSessionCard';
import { useNow } from '../hooks/useNow';
import { SavedWorkoutList } from '../workouts/SavedWorkoutList';

const LOADING = 'loading' as const;

function ImproviseBlock() {
  const [, navigate] = useLocation();
  const [failed, setFailed] = useState(false);
  // A second tap before the first start resolves must not start anything.
  const starting = useRef(false);

  async function start() {
    if (starting.current) return;
    starting.current = true;
    setFailed(false);
    try {
      const outcome = await startSession(db);
      if (outcome.kind === 'started' || outcome.kind === 'already_active') {
        navigate('/session');
      } else {
        setFailed(true);
      }
    } finally {
      starting.current = false;
    }
  }

  return (
    <Box>
      <Text fontSize="13px" color="fg.muted" mb="2">
        {sessionCopy.train.improviseLabel}
      </Text>
      <Button
        type="button"
        colorPalette="accent"
        h="14"
        w="full"
        gap="2"
        onClick={() => void start()}
      >
        <PlusIcon />
        {sessionCopy.train.improviseName}
      </Button>
      {failed ? (
        <Text role="alert" fontSize="13px" color="danger.fg" mt="2">
          {sessionCopy.start.failed}
        </Text>
      ) : null}
    </Box>
  );
}

/** The way back into a live session: its label, set count and minutes, and Resume session. */
function ActiveSessionCard({ view }: { view: SessionView }) {
  const [, navigate] = useLocation();
  const now = useNow();
  const setCount = view.cards.reduce((total, card) => total + card.sets.length, 0);
  const minutes = elapsedMinutes(view.session.startedAt, now);

  return (
    <SectionCard heading={sessionCopy.train.activeHeading}>
      <Text fontSize="16px" overflowWrap="anywhere">
        {sessionCopy.train.activeMeta(
          sessionCopy.displayLabel(view.session.label),
          setCount,
          minutes,
        )}
      </Text>
      <Button
        type="button"
        colorPalette="accent"
        h="14"
        w="full"
        onClick={() => navigate('/session')}
      >
        {sessionCopy.train.resume}
      </Button>
    </SectionCard>
  );
}

export function Train() {
  // The whole view (not just the session row) so the card's set count follows each logged set.
  // LOADING while the first read resolves: neither the Improvise block nor the card shows.
  const active = useLiveQuery(() => loadActiveSessionView(db), [], LOADING);

  return (
    <>
      <ScreenHeader
        title={shellCopy.train.title}
        right={
          <Link
            href="#/settings"
            aria-label={shellCopy.train.settingsLabel}
            display="inline-flex"
            alignItems="center"
            justifyContent="center"
            boxSize="12"
            color="fg"
            borderRadius="full"
          >
            <svg
              role="img"
              aria-label={shellCopy.train.settingsLabel}
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
        }
      />
      {active === null ? <ImproviseBlock /> : null}
      {active !== null && active !== LOADING ? <ActiveSessionCard view={active} /> : null}
      <SavedWorkoutList />
      <LastSessionCard />
    </>
  );
}

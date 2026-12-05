import { Box, Button, Link, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionView } from '../../db/sessionRepo';
import { elapsedMinutes } from '../../domain/session/lifecycle';
import { SearchIcon } from '../components/icons';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { sessionCopy } from '../copy/session';
import { shellCopy } from '../copy/shell';
import { LastSessionCard } from '../history/LastSessionCard';
import { useNow } from '../hooks/useNow';
import { StartSheet } from '../session/StartSheet';
import { SavedWorkoutList } from '../workouts/SavedWorkoutList';

const LOADING = 'loading' as const;

// A plain Box, not a section: the Phase 1 shell test counts one section in Train's main.
function ImproviseBlock() {
  const [open, setOpen] = useState(false);
  return (
    <Box>
      <Text fontSize="13px" color="fg.muted" mb="2">
        {sessionCopy.train.improviseLabel}
      </Text>
      <Button
        type="button"
        aria-label={sessionCopy.train.improviseName}
        onClick={() => setOpen(true)}
        size="2xl"
        w="full"
        justifyContent="flex-start"
        gap="3"
        px="4"
        bg="bg.panel"
        color="fg.muted"
        borderWidth="1px"
        borderColor="border"
        borderRadius="2xl"
        fontWeight="normal"
        _hover={{ bg: 'bg.muted' }}
      >
        <SearchIcon />
        {sessionCopy.train.improviseField}
      </Button>
      <StartSheet open={open} onClose={() => setOpen(false)} />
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
        {sessionCopy.train.activeMeta(view.session.label, setCount, minutes)}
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
  // Treated as empty while the first read resolves, so the Phase 1 empty line never waits.
  const sessionCount = useLiveQuery(() => db.sessions.count(), [], 0);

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
      {sessionCount === 0 ? (
        <SectionCard>
          <Text fontSize="14px" color="fg.muted">
            {shellCopy.train.empty}
          </Text>
        </SectionCard>
      ) : null}
    </>
  );
}

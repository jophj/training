import { Button, chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useRef, useState } from 'react';
import { Link as RouterLink, useLocation } from 'wouter';
import { startFromTemplate } from '../../app/commands/startFromTemplate';
import { db } from '../../db/schema';
import { listSavedWorkouts, type SavedWorkoutRow } from '../../db/templateRepo';
import { wholeKg } from '../../domain/stats/volume';
import { PlusIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { formatSessionDate, formatVolumeKg } from '../copy/volume';
import { workoutsCopy } from '../copy/workouts';

// The wouter link keeps hash routing; chakra() lets it take style props.
const RowLink = chakra(RouterLink);
const NewLink = chakra(RouterLink);

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

type RowProps = {
  row: SavedWorkoutRow;
  /** Null while a session is active: the Start pill is not rendered then (D-30, D-31). */
  onStart: ((templateId: string) => void) | null;
  starting: boolean;
};

function SavedWorkoutRowView({ row, onStart, starting }: RowProps) {
  const { template, exerciseCount, last } = row;
  const metaId = useId();
  const meta =
    last === null
      ? workoutsCopy.list.metaNever(exerciseCount)
      : workoutsCopy.list.metaLast(
          exerciseCount,
          formatSessionDate(last.localDate),
          formatVolumeKg(wholeKg(last.volumeCentikg)),
        );
  return (
    <Flex bg="bg.panel" borderRadius="2xl" p="4" minH="20" gap="4" align="center">
      <RowLink
        href={`/workouts/${template.id}`}
        aria-label={workoutsCopy.list.editLabel(template.name)}
        aria-describedby={metaId}
        flex="1"
        minW="0"
        textDecoration="none"
        color="fg"
        _hover={{ textDecoration: 'none' }}
      >
        <Stack gap="1">
          <Heading as="h3" fontFamily="heading" fontSize="20px" fontWeight="semibold" truncate>
            {template.name}
          </Heading>
          {/* Wraps to two lines at 360px and the row grows; the name above stays on one line. */}
          <Text id={metaId} fontSize="13px" color="fg.muted" lineClamp="2">
            {meta}
          </Text>
        </Stack>
      </RowLink>
      {onStart === null ? null : (
        <Button
          type="button"
          colorPalette="gray"
          variant="subtle"
          size="xl"
          flexShrink="0"
          fontSize="16px"
          fontWeight="semibold"
          borderRadius="full"
          aria-label={workoutsCopy.list.startLabel(template.name)}
          disabled={starting}
          onClick={() => onStart(template.id)}
        >
          {workoutsCopy.list.start}
        </Button>
      )}
    </Flex>
  );
}

/**
 * The saved workouts with a New workout button, shared by Train and Workouts. The root is a Box,
 * not a section: the Phase 1 shell test counts one section in Train's main.
 *
 * Assumptions (UI-SPEC leaves them open): every saved workout is listed with no cap (a personal
 * list stays under about 15 rows), and two workouts may share a name and are told apart by their
 * meta line only (D-23).
 */
export function SavedWorkoutList() {
  const [, navigate] = useLocation();
  // The session row alone is enough here: the pill only needs to know whether one is active.
  // 'loading' hides the pills until the first read answers, so a started session never gets a
  // second Start offered.
  const active = useLiveQuery(
    async () => {
      try {
        return (await db.sessions.where('status').equals('active').first()) ?? null;
      } catch {
        return FAILED;
      }
    },
    [],
    LOADING,
  );
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const inFlight = useRef(false);

  async function onStart(templateId: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setStarting(true);
    setStartFailed(false);
    try {
      const outcome = await startFromTemplate(db, templateId);
      // A session that is already running (a second tab, or a tap before the live query caught up)
      // is resumed, as StartSheet does; only a real failure is shown.
      if (outcome.kind === 'started' || outcome.kind === 'already_active') {
        navigate('/session');
      } else {
        setStartFailed(true);
      }
    } finally {
      inFlight.current = false;
      setStarting(false);
    }
  }

  // The querier catches: useLiveQuery would rethrow a failed read from render, and the app has no
  // error boundary. The sentinel keeps the failure local to this block.
  const rows = useLiveQuery(
    async () => {
      try {
        return await listSavedWorkouts(db);
      } catch {
        return FAILED;
      }
    },
    [],
    LOADING,
  );

  return (
    <Stack gap="3">
      <Flex justify="space-between" align="center">
        <Heading as="h2" fontFamily="heading" fontSize="16px" fontWeight="semibold">
          {workoutsCopy.list.heading}
        </Heading>
        <NewLink
          href="/workouts/new"
          display="inline-flex"
          alignItems="center"
          gap="2"
          minH="12"
          px="3"
          borderRadius="full"
          fontSize="16px"
          fontWeight="semibold"
          color="fg"
          textDecoration="none"
          _hover={{ textDecoration: 'none', bg: 'bg.muted' }}
        >
          <PlusIcon />
          {workoutsCopy.list.newButton}
        </NewLink>
      </Flex>
      {rows === LOADING ? null : rows === FAILED ? (
        <Text role="alert" fontSize="13px" color="danger.fg">
          {workoutsCopy.list.error}
        </Text>
      ) : rows.length === 0 ? (
        <Stack gap="1">
          <Text fontSize="16px" fontWeight="semibold">
            {workoutsCopy.list.emptyHeading}
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {workoutsCopy.list.emptyBody}
          </Text>
        </Stack>
      ) : (
        <Stack gap="2">
          {rows.map((row) => (
            <SavedWorkoutRowView
              key={row.template.id}
              row={row}
              onStart={active === null ? (id) => void onStart(id) : null}
              starting={starting}
            />
          ))}
        </Stack>
      )}
      {startFailed ? (
        <Text role="alert" fontSize="13px" color="danger.fg">
          {sessionCopy.start.failed}
        </Text>
      ) : null}
    </Stack>
  );
}

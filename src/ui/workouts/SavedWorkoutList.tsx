import { chakra, Flex, Heading, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link as RouterLink } from 'wouter';
import { db } from '../../db/schema';
import { listSavedWorkouts, type SavedWorkoutRow } from '../../db/templateRepo';
import { PlusIcon } from '../components/icons';
import { workoutsCopy } from '../copy/workouts';

// The wouter link keeps hash routing; chakra() lets it take style props.
const RowLink = chakra(RouterLink);
const NewLink = chakra(RouterLink);

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

function SavedWorkoutRowView({ row }: { row: SavedWorkoutRow }) {
  const { template, exerciseCount } = row;
  return (
    <Flex bg="bg.panel" borderRadius="2xl" p="4" minH="20" gap="4" align="center">
      <RowLink
        href={`/workouts/${template.id}`}
        aria-label={workoutsCopy.list.editLabel(template.name)}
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
          <Text fontSize="13px" color="fg.muted">
            {workoutsCopy.exerciseCount(exerciseCount)}
          </Text>
        </Stack>
      </RowLink>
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
            <SavedWorkoutRowView key={row.template.id} row={row} />
          ))}
        </Stack>
      )}
    </Stack>
  );
}

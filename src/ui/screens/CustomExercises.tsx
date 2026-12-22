import { Box, chakra, Flex, Heading, HStack, IconButton, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useId, useState } from 'react';
import { loadCustomExercises } from '../../db/exerciseRepo';
import { db, type Exercise } from '../../db/schema';
import { ExerciseFormSheet } from '../components/ExerciseFormSheet';
import { BackIcon } from '../components/icons';
import { SectionCard } from '../components/SectionCard';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { useLeave } from '../hooks/useTrackedHashLocation';
import { insetBottom, insetTop } from '../theme/insets';

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

/** The full-screen frame: Back and the title fixed on top, the body scrolling below. */
function Frame({ children }: { children?: ReactNode }) {
  const leave = useLeave();

  return (
    <Flex direction="column" h="100dvh">
      <Box as="header" pt={insetTop} px="4" pb="2">
        <HStack gap="2" align="start">
          <IconButton
            type="button"
            variant="ghost"
            boxSize="12"
            borderRadius="full"
            flexShrink="0"
            color="fg"
            aria-label={exercisesCopy.list.back}
            onClick={leave}
          >
            <BackIcon />
          </IconButton>
          <Stack flex="1" minW="0" pt="2">
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize="20px"
              fontWeight="semibold"
              lineHeight="1.2"
            >
              {exercisesCopy.list.title}
            </Heading>
          </Stack>
        </HStack>
      </Box>
      <Stack
        as="main"
        flex="1"
        minH="0"
        overflowY="auto"
        px="4"
        pt="2"
        pb={`calc(${insetBottom} + 16px)`}
        gap="2"
      >
        {children}
      </Stack>
    </Flex>
  );
}

/** One exercise. The whole row is the one tap target and opens the edit form. */
function ExerciseRow({ exercise, onEdit }: { exercise: Exercise; onEdit: () => void }) {
  const metaId = useId();

  return (
    <chakra.button
      type="button"
      display="flex"
      alignItems="center"
      gap="4"
      w="full"
      minH="16"
      flexShrink="0"
      p="4"
      bg="bg.panel"
      borderRadius="2xl"
      textAlign="start"
      color="fg"
      cursor="pointer"
      focusVisibleRing="outside"
      aria-label={exercisesCopy.edit.label(exercise.name)}
      aria-describedby={metaId}
      onClick={onEdit}
    >
      <Stack as="span" gap="1" flex="1" minW="0">
        <Text as="span" fontSize="16px" fontWeight="semibold" lineClamp="2" wordBreak="break-word">
          {exercise.name}
        </Text>
        <Text as="span" id={metaId} fontSize="13px" color="fg.muted">
          {exercisesCopy.search.meta(
            equipmentLabel(exercise.equipment),
            muscleLabel(exercise.primaryMuscle),
          )}
        </Text>
      </Stack>
      <Text as="span" fontSize="13px" color="fg.muted" flexShrink="0">
        {exercisesCopy.edit.action}
      </Text>
    </chakra.button>
  );
}

/**
 * Every non-archived custom exercise, each editable with the shared exercise form. Full screen,
 * outside the tab shell. Nothing renders under the header before the first live answer, so a wrong
 * empty state never flashes.
 */
export function CustomExercises() {
  // The querier catches: useLiveQuery would rethrow a failed read from render, and the app has no
  // error boundary.
  const rows = useLiveQuery(
    async () => {
      try {
        return await loadCustomExercises(db);
      } catch {
        return FAILED;
      }
    },
    [],
    LOADING,
  );
  // Kept apart from the open flag, so the form keeps its exercise while it animates closed.
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  function edit(exercise: Exercise) {
    setEditing(exercise);
    setEditOpen(true);
  }

  return (
    <Frame>
      {rows === LOADING ? null : rows === FAILED ? (
        <SectionCard>
          <Text fontSize="16px" role="alert">
            {exercisesCopy.list.error}
          </Text>
        </SectionCard>
      ) : rows.length === 0 ? (
        <Stack gap="1">
          <Text fontSize="16px" fontWeight="semibold">
            {exercisesCopy.list.emptyHeading}
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {exercisesCopy.list.emptyBody}
          </Text>
        </Stack>
      ) : (
        rows.map((exercise) => (
          <ExerciseRow key={exercise.id} exercise={exercise} onEdit={() => edit(exercise)} />
        ))
      )}
      {editing === null ? null : (
        <ExerciseFormSheet
          open={editOpen}
          onClose={() => setEditOpen(false)}
          backLabel={exercisesCopy.edit.back}
          mode={{ kind: 'edit', exercise: editing, onUpdated: () => setEditOpen(false) }}
        />
      )}
    </Frame>
  );
}

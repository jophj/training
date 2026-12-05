import { Box, chakra, Flex, IconButton, Input, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, type Exercise } from '../../db/schema';
import { normalizeKey } from '../../domain/keys';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { sessionCopy } from '../copy/session';
import { CloseIcon, SearchIcon } from './icons';

const MAX_ROWS = 30;
const NO_ROWS: Exercise[] = [];

export interface ExerciseSearchProps {
  onSelect: (exerciseId: string) => void;
  /** Exercises already in the session; their rows carry the "In session" tag. */
  sessionExerciseIds?: readonly string[];
  /** Failure text shown under the input. */
  error?: string | null;
}

async function findExercises(key: string): Promise<Exercise[]> {
  if (key === '') return NO_ROWS;
  const rows = await db.exercises
    .filter((exercise) => exercise.archivedAt === null && exercise.nameKey.includes(key))
    .toArray();
  // Names that start with the query come first, then alphabetical.
  rows.sort((a, b) => {
    const aStarts = a.nameKey.startsWith(key) ? 0 : 1;
    const bStarts = b.nameKey.startsWith(key) ? 0 : 1;
    return aStarts - bStarts || a.nameKey.localeCompare(b.nameKey);
  });
  return rows.slice(0, MAX_ROWS);
}

/**
 * The thin exercise search shared by the Start, Add and Swap sheets: a 56px input and the
 * non-archived exercises whose name contains the query. Ranked sections, done-before history and
 * Create arrive in 02-08; this component's props stay as they are.
 */
export function ExerciseSearch({ onSelect, sessionExerciseIds, error }: ExerciseSearchProps) {
  const [query, setQuery] = useState('');
  const key = normalizeKey(query);
  const rows = useLiveQuery(() => findExercises(key), [key], NO_ROWS);
  const inSession = new Set(sessionExerciseIds);

  return (
    <Stack gap="2" flex="1" minH="0">
      <Flex
        align="center"
        gap="2"
        h="14"
        px="4"
        bg="bg.panel"
        borderWidth="1px"
        borderColor="border"
        borderRadius="2xl"
        _focusWithin={{ borderColor: 'accent.border' }}
      >
        <SearchIcon color="fg.muted" />
        <Input
          aria-label={sessionCopy.start.exerciseField}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder={sessionCopy.start.exercisePlaceholder}
          variant="subtle"
          bg="transparent"
          borderWidth="0"
          px="0"
          h="full"
          fontSize="16px"
          outline="none"
          _focusVisible={{ outline: 'none', boxShadow: 'none' }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {query === '' ? null : (
          <IconButton
            variant="ghost"
            boxSize="12"
            borderRadius="full"
            aria-label={exercisesCopy.search.clear}
            onClick={() => setQuery('')}
          >
            <CloseIcon />
          </IconButton>
        )}
      </Flex>

      {error ? (
        <Text fontSize="13px" color="#FF7B7F" role="alert">
          {error}
        </Text>
      ) : null}

      <Stack gap="0" flex="1" minH="0" overflowY="auto">
        {key === '' ? (
          <Text fontSize="14px" color="fg.muted" py="3">
            {exercisesCopy.search.typeName}
          </Text>
        ) : (
          rows.map((exercise) => (
            <chakra.button
              key={exercise.id}
              type="button"
              onClick={() => onSelect(exercise.id)}
              display="flex"
              alignItems="center"
              justifyContent="space-between"
              gap="3"
              w="full"
              minH="14"
              py="2"
              textAlign="left"
              borderBottomWidth="1px"
              borderColor="border"
              cursor="pointer"
              touchAction="manipulation"
            >
              <Box minW="0">
                <Text fontSize="16px" fontWeight="semibold" lineClamp="2">
                  {exercise.name}
                </Text>
                <Text fontSize="13px" color="fg.muted">
                  {exercisesCopy.search.meta(
                    equipmentLabel(exercise.equipment),
                    muscleLabel(exercise.primaryMuscle),
                  )}
                </Text>
              </Box>
              {inSession.has(exercise.id) ? (
                <Text fontSize="13px" color="fg.muted" flexShrink="0">
                  {exercisesCopy.search.inSession}
                </Text>
              ) : null}
            </chakra.button>
          ))
        )}
      </Stack>
    </Stack>
  );
}

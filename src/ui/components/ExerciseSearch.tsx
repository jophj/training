import { Box, Button, chakra, Flex, IconButton, Input, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useMemo, useState } from 'react';
import { loadDoneBefore, loadSearchDocs } from '../../db/exerciseRepo';
import { db } from '../../db/schema';
import {
  createExerciseIndex,
  partitionResults,
  type ResultRow,
  type SearchDoc,
  searchExercises,
} from '../../domain/exercises/search';
import { localDaysBetween } from '../../domain/time';
import { formatKg } from '../../domain/units';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { relativeDay } from '../copy/relative';
import { sessionCopy } from '../copy/session';
import { ExerciseFormSheet } from './ExerciseFormSheet';
import { CloseIcon, PlusIcon, SearchIcon } from './icons';

export interface ExerciseSearchProps {
  onSelect: (exerciseId: string) => void;
  /** Exercises already in the session; their rows carry the "In session" tag. */
  sessionExerciseIds?: readonly string[];
  /** The tag on those rows; defaults to "In session" (the saved-workout editor passes "In workout"). */
  tagLabel?: string;
  /** Failure text shown under the input. */
  error?: string | null;
}

/** The exercise name with the matched ranges in the accent colour (text colour only). */
function HighlightedName({
  name,
  ranges,
}: {
  name: string;
  ranges: ReadonlyArray<readonly [number, number]>;
}) {
  const parts: Array<{ text: string; marked: boolean }> = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start < cursor) continue;
    if (start > cursor) parts.push({ text: name.slice(cursor, start), marked: false });
    parts.push({ text: name.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < name.length) parts.push({ text: name.slice(cursor), marked: false });
  return (
    <>
      {parts.map((part, position) => (
        // The parts are positional slices of one string, so the index is a stable key.
        // biome-ignore lint/suspicious/noArrayIndexKey: positional slices of a single string
        <Fragment key={position}>
          {part.marked ? (
            <chakra.span display="inline" color="accent.fg">
              {part.text}
            </chakra.span>
          ) : (
            part.text
          )}
        </Fragment>
      ))}
    </>
  );
}

interface ResultButtonProps {
  row: ResultRow;
  /** 64 for Done before rows, 56 for Exercise database rows. */
  minH: '16' | '14';
  inSession: boolean;
  tagLabel: string;
  onSelect: (exerciseId: string) => void;
  onEdit: (exercise: SearchDoc) => void;
}

function ResultButton({ row, minH, inSession, tagLabel, onSelect, onEdit }: ResultButtonProps) {
  const { doc, doneBefore, highlight } = row;
  return (
    <Flex align="center" gap="2" borderBottomWidth="1px" borderColor="border">
      <chakra.button
        type="button"
        onClick={() => onSelect(doc.id)}
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        gap="3"
        flex="1"
        minW="0"
        minH={minH}
        py="2"
        textAlign="left"
        cursor="pointer"
        touchAction="manipulation"
      >
        <Box minW="0">
          <Text fontSize="16px" fontWeight="semibold" overflowWrap="anywhere" lineClamp="2">
            <HighlightedName name={doc.name} ranges={highlight} />
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {exercisesCopy.search.meta(
              equipmentLabel(doc.equipment),
              muscleLabel(doc.primaryMuscle),
            )}
          </Text>
        </Box>
        {doneBefore || inSession ? (
          <Box flexShrink="0" textAlign="right">
            {doneBefore ? (
              <>
                <Text fontFamily="heading" fontSize="16px" fontWeight="semibold">
                  {exercisesCopy.search.topSet(
                    formatKg(doneBefore.topSet.weightCentikg),
                    doneBefore.topSet.reps,
                  )}
                </Text>
                <Text fontSize="13px" color="fg.muted">
                  {relativeDay(localDaysBetween(doneBefore.lastDoneAt, Date.now()))}
                </Text>
              </>
            ) : null}
            {inSession ? (
              <Text fontSize="13px" color="fg.muted">
                {tagLabel}
              </Text>
            ) : null}
          </Box>
        ) : null}
      </chakra.button>
      {doc.source === 'custom' ? (
        <Button
          type="button"
          variant="ghost"
          h="12"
          flexShrink="0"
          aria-label={exercisesCopy.edit.label(doc.name)}
          onClick={() => onEdit(doc)}
        >
          {exercisesCopy.edit.action}
        </Button>
      ) : null}
    </Flex>
  );
}

function SectionHeading({ children }: { children: string }) {
  return (
    <Text as="h3" fontSize="13px" color="fg.muted" pt="3" pb="1">
      {children}
    </Text>
  );
}

/**
 * The exercise search shared by the Start, Add and Swap sheets: a pinned 56px input and, beneath
 * it, ranked results in two sections (Done before with the last top set and when, then the
 * Exercise database). Everything runs on the device; the query is never logged or sent anywhere.
 */
export function ExerciseSearch({
  onSelect,
  sessionExerciseIds,
  tagLabel = exercisesCopy.search.inSession,
  error,
}: ExerciseSearchProps) {
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SearchDoc | null>(null);

  function openEditor(exercise: SearchDoc | null) {
    setEditing(exercise);
    setFormOpen(true);
  }

  const docs = useLiveQuery(() => loadSearchDocs(db), [], undefined);
  const doneBefore = useLiveQuery(() => loadDoneBefore(db), [], undefined);
  const exerciseIndex = useMemo(() => (docs ? createExerciseIndex(docs) : undefined), [docs]);
  const inSession = useMemo(() => new Set(sessionExerciseIds), [sessionExerciseIds]);

  // Ranked per keystroke: the index is in memory, so there is no debounce.
  const results = useMemo(() => {
    if (!docs || !doneBefore || !exerciseIndex) return undefined;
    return partitionResults({
      query,
      rankedIds: searchExercises(exerciseIndex, query),
      docs,
      doneBefore,
    });
  }, [docs, doneBefore, exerciseIndex, query]);

  const hasQuery = query.trim() !== '';
  const catalogMissing = docs !== undefined && !docs.some((doc) => doc.source === 'bundled');
  const empty = results !== undefined && results.doneBefore.length + results.database.length === 0;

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
        flexShrink="0"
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
        <Text fontSize="13px" color="danger.fg" role="alert">
          {error}
        </Text>
      ) : null}

      <Stack gap="0" flex="1" minH="0" overflowY="auto">
        {results === undefined ? null : (
          <>
            {catalogMissing ? (
              <Text fontSize="14px" color="fg.muted" py="3">
                {exercisesCopy.search.catalogMissing}
              </Text>
            ) : null}
            {!hasQuery && empty ? (
              <Text fontSize="14px" color="fg.muted" py="3">
                {exercisesCopy.search.typeName}
              </Text>
            ) : null}
            {hasQuery && empty ? (
              <Text fontSize="14px" color="fg.muted" py="3">
                {exercisesCopy.search.noMatch(query.trim())}
              </Text>
            ) : null}
            {results.doneBefore.length > 0 ? (
              <>
                <SectionHeading>{exercisesCopy.search.doneBefore}</SectionHeading>
                {results.doneBefore.map((row) => (
                  <ResultButton
                    key={row.doc.id}
                    row={row}
                    minH="16"
                    tagLabel={tagLabel}
                    inSession={inSession.has(row.doc.id)}
                    onSelect={onSelect}
                    onEdit={openEditor}
                  />
                ))}
              </>
            ) : null}
            {results.database.length > 0 ? (
              <>
                <SectionHeading>{exercisesCopy.search.database}</SectionHeading>
                {results.database.map((row) => (
                  <ResultButton
                    key={row.doc.id}
                    row={row}
                    minH="14"
                    tagLabel={tagLabel}
                    inSession={inSession.has(row.doc.id)}
                    onSelect={onSelect}
                    onEdit={openEditor}
                  />
                ))}
              </>
            ) : null}
            {results.showCreate ? (
              <chakra.button
                type="button"
                onClick={() => openEditor(null)}
                display="flex"
                alignItems="center"
                gap="3"
                w="full"
                minH="14"
                mt="3"
                px="4"
                py="2"
                textAlign="left"
                borderWidth="1px"
                borderStyle="dashed"
                borderColor="border.emphasized"
                borderRadius="2xl"
                fontSize="16px"
                fontWeight="semibold"
                cursor="pointer"
                touchAction="manipulation"
              >
                <PlusIcon flexShrink="0" />
                <Text as="span" overflowWrap="anywhere" lineClamp="2">
                  {exercisesCopy.search.create(query.trim())}
                </Text>
              </chakra.button>
            ) : null}
          </>
        )}
      </Stack>

      <ExerciseFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        mode={
          editing
            ? {
                kind: 'edit',
                exercise: editing,
                onUpdated: (name) => {
                  if (name !== editing.name) setQuery(name);
                  setFormOpen(false);
                },
              }
            : {
                kind: 'create',
                initialName: query.trim(),
                onCreated: (exerciseId) => {
                  setFormOpen(false);
                  onSelect(exerciseId);
                },
              }
        }
      />
    </Stack>
  );
}

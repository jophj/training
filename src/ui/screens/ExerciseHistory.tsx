import { Box, Button, Flex, Heading, HStack, IconButton, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useMemo, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { type ExerciseHistoryInput, loadExerciseHistory } from '../../db/exerciseHistoryRepo';
import { db } from '../../db/schema';
import { exerciseBests, exerciseSessions, exerciseTrend } from '../../domain/stats/exerciseHistory';
import { groupOf } from '../../domain/stats/muscleGroups';
import { BackIcon } from '../components/icons';
import { SectionCard } from '../components/SectionCard';
import { exerciseHistoryCopy } from '../copy/exerciseHistory';
import { equipmentLabel } from '../copy/exercises';
import { historyCopy } from '../copy/history';
import { muscleGroupLabel } from '../copy/muscleGroups';
import { sessionCopy } from '../copy/session';
import { BestSetsCard } from '../stats/BestSetsCard';
import { ExerciseSessionCard } from '../stats/ExerciseSessionCard';
import { ExerciseTrendCard } from '../stats/ExerciseTrendCard';
import { exerciseIdFromParam } from '../stats/routes';
import { insetBottom, insetTop } from '../theme/insets';

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

/** Sessions shown at first, and added per tap on 'Show more sessions' (D-20). */
const PAGE_SIZE = 20;

/** What a link with no usable id reads as: no row and no sets, so the not-found state. */
const NO_HISTORY: ExerciseHistoryInput = { exercise: undefined, sessions: [], bodyweights: [] };

/** The full-screen frame: Back and the title block fixed on top, the body scrolling below. */
function Frame({ title, meta, children }: { title?: string; meta?: string; children?: ReactNode }) {
  const [, navigate] = useLocation();

  function leave() {
    if (window.history.length > 1) window.history.back();
    else navigate('/stats', { replace: true });
  }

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
            aria-label={exerciseHistoryCopy.back}
            onClick={leave}
          >
            <BackIcon />
          </IconButton>
          <Stack flex="1" minW="0" gap="1" pt="2">
            {title === undefined ? null : (
              <Heading
                as="h1"
                fontFamily="heading"
                fontSize="20px"
                fontWeight="semibold"
                lineHeight="1.2"
                lineClamp="2"
              >
                {title}
              </Heading>
            )}
            {meta === undefined ? null : (
              <Text fontSize="13px" color="fg.muted">
                {meta}
              </Text>
            )}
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
        gap="4"
      >
        {children}
      </Stack>
    </Flex>
  );
}

function NotFound() {
  const [, navigate] = useLocation();
  return (
    <SectionCard>
      <Text fontSize="16px">{exerciseHistoryCopy.notFound}</Text>
      <Button
        type="button"
        colorPalette="gray"
        variant="subtle"
        minH="12"
        onClick={() => navigate('/stats', { replace: true })}
      >
        {exerciseHistoryCopy.backToStats}
      </Button>
    </SectionCard>
  );
}

function HistoryBody({ input }: { input: ExerciseHistoryInput }) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { exercise } = input;
  const loadType = exercise?.loadType ?? 'external';
  const views = useMemo(() => exerciseSessions(input, loadType), [input, loadType]);
  const trend = useMemo(() => exerciseTrend(views, loadType), [views, loadType]);
  const bests = useMemo(() => exerciseBests(views, loadType), [views, loadType]);

  if (exercise === undefined && views.length === 0) {
    return (
      <Frame>
        <NotFound />
      </Frame>
    );
  }

  let meta: string | undefined;
  if (exercise !== undefined) {
    const equipment = equipmentLabel(exercise.equipment);
    meta = exerciseHistoryCopy.meta(equipment, muscleGroupLabel(groupOf(exercise.primaryMuscle)));
    if (exercise.loadType === 'bodyweight' && equipment !== equipmentLabel('body only')) {
      meta += exerciseHistoryCopy.bodyweightSuffix;
    }
  }

  return (
    <Frame title={exercise?.name ?? sessionCopy.card.unknownExercise} meta={meta}>
      {views.length === 0 ? (
        <SectionCard>
          <Text fontSize="16px">{exerciseHistoryCopy.empty}</Text>
        </SectionCard>
      ) : (
        <>
          <ExerciseTrendCard trend={trend} />
          <BestSetsCard trend={trend} bests={bests} loadType={loadType} />
          <HStack justify="space-between" align="baseline">
            <Heading as="h2" fontSize="16px" fontWeight="semibold">
              {exerciseHistoryCopy.sessions.heading}
            </Heading>
            <Text fontSize="13px" color="fg.muted">
              {exerciseHistoryCopy.sessions.count(views.length)}
            </Text>
          </HStack>
          <Stack gap="2">
            {views.slice(0, visibleCount).map((view) => (
              <ExerciseSessionCard key={view.session.id} view={view} loadType={loadType} />
            ))}
          </Stack>
          {views.length > visibleCount ? (
            <Button
              type="button"
              colorPalette="gray"
              variant="subtle"
              w="full"
              minH="12"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            >
              {historyCopy.list.showMore}
            </Button>
          ) : null}
        </>
      )}
    </Frame>
  );
}

/**
 * Every past set of one exercise, newest finished session first (HIST-03). Full screen, outside the
 * tab shell, read only: it writes nothing and requests no backup. Nothing renders under the header
 * before the first live answer, so a wrong state never flashes.
 */
export function ExerciseHistory() {
  const { exerciseId: raw } = useParams<{ exerciseId: string }>();
  const exerciseId = exerciseIdFromParam(raw);
  // The querier catches: useLiveQuery would rethrow a failed read from render, and the app has no
  // error boundary.
  const history = useLiveQuery(
    async () => {
      if (exerciseId === null) return NO_HISTORY;
      try {
        return await loadExerciseHistory(db, exerciseId);
      } catch {
        return FAILED;
      }
    },
    [exerciseId],
    LOADING,
  );

  if (history === LOADING) return <Frame />;
  if (history === FAILED) {
    return (
      <Frame>
        <SectionCard>
          <Text fontSize="16px" role="alert">
            {exerciseHistoryCopy.error}
          </Text>
        </SectionCard>
      </Frame>
    );
  }
  return <HistoryBody key={exerciseId ?? ''} input={history} />;
}

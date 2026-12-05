import { Box, chakra, Grid, HStack, Stack, Text } from '@chakra-ui/react';
import { Link } from 'wouter';
import type { LoadType, SetEntry } from '../../db/schema';
import type { ExerciseSessionView } from '../../domain/stats/exerciseHistory';
import { wholeKg } from '../../domain/stats/volume';
import { formatRir } from '../../domain/units';
import { ChevronRightIcon } from '../components/icons';
import { exerciseHistoryCopy } from '../copy/exerciseHistory';
import { sessionCopy } from '../copy/session';
import { formatLoad, formatSessionDate, formatVolumeKg } from '../copy/volume';
import { HISTORY_SET_ROW_COLUMNS, HistorySetGridHeader } from '../history/HistorySetRow';

const HeaderLink = chakra(Link);

function SetRow({ set, number, loadType }: { set: SetEntry; number: number; loadType: LoadType }) {
  const marker = set.kind === 'normal' ? null : sessionCopy.card.markers[set.kind];
  const markerName = set.kind === 'normal' ? undefined : sessionCopy.card.tags[set.kind];
  return (
    <Grid
      templateColumns={HISTORY_SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      minH="40px"
      data-set-id={set.id}
    >
      <Box>
        <Text fontSize="16px" color="fg.muted">
          {number}
        </Text>
        {marker === null ? null : (
          <Text
            role="img"
            aria-label={markerName}
            fontSize="13px"
            fontWeight="600"
            color="fg.muted"
          >
            {marker}
          </Text>
        )}
      </Box>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold">
        {formatLoad(loadType, set.weightCentikg)}
      </Text>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold">
        {set.reps}
      </Text>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold">
        {formatRir(set.rirHalves)}
      </Text>
    </Grid>
  );
}

export interface ExerciseSessionCardProps {
  view: ExerciseSessionView;
  loadType: LoadType;
}

/**
 * One past session of one exercise: a link to the session in History with its date, label and this
 * exercise's working volume, then every set of the exercise in logged order. Read only.
 */
export function ExerciseSessionCard({ view, loadType }: ExerciseSessionCardProps) {
  const { session, sets } = view;
  const dateText = formatSessionDate(session.localDate);
  return (
    <Stack as="article" bg="bg.panel" borderRadius="2xl" p="4" gap="2">
      <HeaderLink
        href={`/history/${encodeURIComponent(session.id)}`}
        aria-label={exerciseHistoryCopy.sessions.open(
          dateText,
          sessionCopy.displayLabel(session.label),
        )}
        display="block"
        minH="12"
        borderRadius="md"
        _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' }}
      >
        <HStack gap="2" minH="12">
          <Text fontSize="16px" fontWeight="600" whiteSpace="nowrap">
            {dateText}
          </Text>
          <Text fontSize="16px" color="fg.muted" flex="1" minW="0" truncate>
            {sessionCopy.displayLabel(session.label)}
          </Text>
          <Text fontSize="13px" color="fg.muted" whiteSpace="nowrap">
            {exerciseHistoryCopy.sessions.volume(formatVolumeKg(wholeKg(view.volumeCentikg)))}
          </Text>
          <ChevronRightIcon boxSize="6" color="fg.subtle" flexShrink="0" />
        </HStack>
      </HeaderLink>
      <HistorySetGridHeader />
      {sets.map((set, position) => (
        <SetRow key={set.id} set={set} number={position + 1} loadType={loadType} />
      ))}
    </Stack>
  );
}

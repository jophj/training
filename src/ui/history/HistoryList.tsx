import { Button, chakra, HStack, Stack, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { Link as RouterLink } from 'wouter';
import type { HistorySummary } from '../../db/historyRepo';
import { wholeKg } from '../../domain/stats/volume';
import { ChevronRightIcon } from '../components/icons';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatSessionDate, formatVolumeKg } from '../copy/volume';
import { FAILED, LOADING, useLiveData } from '../data/liveData';
import { HISTORY_PAGE_SIZE, historyQuery } from '../data/queries';

// The wouter link keeps hash routing; chakra() lets it take style props.
const RowLink = chakra(RouterLink);

function HistoryRow({ summary }: { summary: HistorySummary }) {
  const { session, figures } = summary;
  return (
    <RowLink
      href={`/history/${session.id}`}
      display="flex"
      alignItems="center"
      gap="2"
      minH="72px"
      p="4"
      bg="bg.panel"
      borderRadius="2xl"
      color="fg"
      textDecoration="none"
      _hover={{ textDecoration: 'none', bg: 'bg.muted' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' }}
    >
      <Stack flex="1" minW="0" gap="1">
        <HStack gap="2" minW="0">
          <Text fontSize="16px" fontWeight="semibold" whiteSpace="nowrap" flexShrink={0}>
            {formatSessionDate(session.localDate)}
          </Text>
          <Text fontSize="16px" color="fg.muted" minW="0" truncate>
            {sessionCopy.displayLabel(session.label)}
          </Text>
        </HStack>
        <Text fontSize="13px" color="fg.muted">
          {historyCopy.list.rowFigures(
            formatVolumeKg(wholeKg(figures.volumeCentikg)),
            figures.workingSets,
            figures.durationMinutes,
          )}
        </Text>
      </Stack>
      <ChevronRightIcon color="fg.subtle" />
    </RowLink>
  );
}

/**
 * Finished sessions, newest first, with date, label, volume, working sets and duration (HIST-01).
 * The active session is never listed. Figures are computed inside the live query, so a history edit
 * changes the rows at once (D-24).
 */
export function HistoryList() {
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);
  // A deps change keeps the previous page until the next one answers, so Show more stays mounted
  // (and focused) while the next 30 rows load.
  const page = useLiveData(historyQuery(limit));

  if (page === LOADING) {
    return null;
  }
  if (page === FAILED) {
    return (
      <Text role="alert" fontSize="13px" color="danger.fg">
        {historyCopy.list.error}
      </Text>
    );
  }
  if (page.rows.length === 0) {
    return (
      <Stack gap="1" pt="8">
        <Text fontSize="16px" fontWeight="semibold">
          {historyCopy.list.emptyHeading}
        </Text>
        <Text fontSize="13px" color="fg.muted">
          {historyCopy.list.emptyBody}
        </Text>
      </Stack>
    );
  }
  return (
    <Stack gap="2">
      {page.rows.map((summary) => (
        <HistoryRow key={summary.session.id} summary={summary} />
      ))}
      {page.hasMore ? (
        <Button
          type="button"
          colorPalette="gray"
          variant="subtle"
          size="xl"
          w="full"
          fontSize="16px"
          fontWeight="semibold"
          onClick={() => setLimit(limit + HISTORY_PAGE_SIZE)}
        >
          {historyCopy.list.showMore}
        </Button>
      ) : null}
    </Stack>
  );
}

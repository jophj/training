import { chakra, Flex, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link as RouterLink } from 'wouter';
import { lastFinishedSession } from '../../db/historyRepo';
import { db } from '../../db/schema';
import { ChevronRightIcon } from '../components/icons';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatSessionDate } from '../copy/volume';
import { SessionStats } from './SessionStats';

// The wouter link keeps hash routing; chakra() lets it take style props.
const CardLink = chakra(RouterLink);

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

/**
 * The summary of the newest finished session, linking to its history detail (SESS-04). The card is
 * optional on Train: it renders nothing while loading, with no finished session and on a failed
 * read. Figures are computed inside the live query, so a history edit changes the card at once.
 */
export function LastSessionCard() {
  // The querier catches: useLiveQuery would rethrow a failed read from render, and the app has no
  // error boundary.
  const summary = useLiveQuery(
    async () => {
      try {
        return await lastFinishedSession(db);
      } catch {
        return FAILED;
      }
    },
    [],
    LOADING,
  );

  if (summary === LOADING || summary === FAILED || summary === null) {
    return null;
  }
  const { session, figures } = summary;
  const date = formatSessionDate(session.localDate);

  return (
    <CardLink
      href={`/history/${session.id}`}
      aria-label={historyCopy.last.openLabel(sessionCopy.displayLabel(session.label), date)}
      display="block"
      minH="12"
      p="4"
      borderWidth="1px"
      borderColor="border"
      borderRadius="2xl"
      bg="transparent"
      color="fg"
      textDecoration="none"
      _hover={{ textDecoration: 'none', bg: 'bg.muted' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' }}
    >
      <Stack gap="2">
        <Flex align="center" gap="2">
          <Text
            flex="1"
            minW="0"
            fontSize="13px"
            color="fg.muted"
            textTransform="uppercase"
            letterSpacing="0.08em"
            truncate
          >
            {historyCopy.last.heading(date, sessionCopy.displayLabel(session.label))}
          </Text>
          <ChevronRightIcon color="fg.subtle" />
        </Flex>
        <SessionStats figures={figures} />
      </Stack>
    </CardLink>
  );
}

import { Box, Button, chakra, Grid, Stack, Text } from '@chakra-ui/react';
import { useId, useMemo, useState } from 'react';
import { Link as RouterLink } from 'wouter';
import { formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { type E1rmLift, e1rmLifts } from '../../domain/stats/e1rmLifts';
import type { StatsBase } from '../../domain/stats/statsBase';
import type { RangeId } from '../../domain/stats/weeks';
import { formatRir } from '../../domain/units';
import { sessionCopy } from '../copy/session';
import { formatSetText, statsCopy } from '../copy/stats';
import { formatLoad } from '../copy/volume';
import { Sparkline } from './charts/Sparkline';
import { exerciseHistoryPath } from './routes';
import { StatCard } from './StatCard';

// The wouter link keeps hash routing; chakra() lets it take style props.
const RowLink = chakra(RouterLink);

/** Rows shown before 'Show all' (D-31). */
const FIRST_ROWS = 5;

interface E1rmRowProps {
  lift: E1rmLift;
  first: boolean;
}

/**
 * One lift: name, sparkline, latest top-set e1RM, the best set of the range and the change from the
 * first session. The whole row is the link to the exercise page; its text follows as the
 * description. Every figure is `fg`: nothing marks a new best (D-09).
 */
function E1rmRow({ lift, first }: E1rmRowProps) {
  const copy = statsCopy.e1rm;
  const textId = useId();
  const name = lift.exercise?.name ?? sessionCopy.card.unknownExercise;
  const latestTenths = lift.latest.top.tenths;
  const firstTenths = lift.first.top.tenths;
  const bestSet = lift.best.top.set;
  const bestText = copy.best(
    formatSetText(
      formatLoad(lift.loadType, bestSet.weightCentikg),
      bestSet.reps,
      formatRir(bestSet.rirHalves),
    ),
  );

  return (
    <RowLink
      href={exerciseHistoryPath(lift.exerciseId)}
      aria-label={copy.openHistory(name)}
      aria-describedby={textId}
      display="block"
      minH="16"
      py="2"
      borderTopWidth={first ? '0' : '1px'}
      borderColor="border.muted"
      borderRadius="8px"
      color="fg"
      textDecoration="none"
      _hover={{ textDecoration: 'none' }}
      _active={{ bg: 'bg.muted' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '2px' }}
    >
      <Grid id={textId} templateColumns="minmax(0,1fr) 72px 64px" columnGap="2" rowGap="1">
        <Text gridColumn="1" gridRow="1" fontSize="16px" fontWeight="semibold" color="fg" truncate>
          {name}
        </Text>
        <Box gridColumn="2" gridRow="1 / span 2" alignSelf="center" justifySelf="center">
          <Sparkline
            values={lift.points.map((point) => point.top.tenths)}
            name={copy.sparklineName(
              name,
              lift.sessionCount,
              formatTenths(firstTenths),
              formatTenths(latestTenths),
            )}
          />
        </Box>
        <Text
          gridColumn="3"
          gridRow="1"
          textAlign="end"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          color="fg"
          lineHeight="1.2"
        >
          {formatTenths(latestTenths)}
        </Text>
        <Text gridColumn="1 / span 2" gridRow="2" fontSize="13px" color="fg.muted">
          {bestText}
        </Text>
        <Text
          gridColumn="3"
          gridRow="2"
          textAlign="end"
          fontSize="13px"
          fontWeight="semibold"
          color="fg"
        >
          {lift.sessionCount === 1 ? statsCopy.dash : formatDeltaTenths(latestTenths, firstTenths)}
        </Text>
      </Grid>
    </RowLink>
  );
}

export interface E1rmCardProps {
  base: StatsBase;
  /** The range the figures belong to; the fold reads the same range from `base`. */
  range: RangeId;
}

/**
 * STAT-02: every lift with an e1RM-eligible set in the range, most trained first. The first five
 * rows show; 'Show all' expands in place and the button keeps focus. The expansion belongs to this
 * mount, so it resets when the user leaves Stats and returns.
 */
export function E1rmCard({ base }: E1rmCardProps) {
  const copy = statsCopy.e1rm;
  const [expanded, setExpanded] = useState(false);
  const lifts = useMemo(() => e1rmLifts(base), [base]);
  const shown = expanded ? lifts : lifts.slice(0, FIRST_ROWS);

  return (
    <StatCard title={copy.title} caption={copy.caption}>
      {lifts.length === 0 ? (
        <Text fontSize="14px" color="fg.muted">
          {copy.empty}
        </Text>
      ) : (
        <Stack gap="0">
          {shown.map((lift, position) => (
            <E1rmRow key={lift.exerciseId} lift={lift} first={position === 0} />
          ))}
        </Stack>
      )}
      {lifts.length > FIRST_ROWS ? (
        <Button
          type="button"
          colorPalette="gray"
          variant="subtle"
          size="xl"
          w="full"
          fontSize="16px"
          fontWeight="semibold"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? copy.showFirst : copy.showAll(lifts.length)}
        </Button>
      ) : null}
    </StatCard>
  );
}

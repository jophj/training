import { Card, chakra, Grid, Heading, HStack, Stack, Text } from '@chakra-ui/react';
import { useId } from 'react';
import { Link as RouterLink } from 'wouter';
import type { ExerciseAsOf } from '../../domain/recap/exerciseAsOf';
import type { RecapExercise } from '../../domain/recap/sessionRecap';
import { formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { wholeKg } from '../../domain/stats/volume';
import { ChevronRightIcon } from '../components/icons';
import { formatSignedKg, recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { statsCopy } from '../copy/stats';
import { formatSessionDate, formatVolumeKg } from '../copy/volume';
import { exerciseHistoryPath } from '../stats/routes';
import { HistorySetGridHeader } from './HistorySetRow';
import { RecapSetRow } from './RecapSetRow';

// The wouter link keeps hash routing; chakra() lets it take style props.
const HeaderLink = chakra(RouterLink);

const DASH = '—';

type Figure = {
  /** The value as shown, '—' when it cannot be computed. */
  valueText: string;
  /** The delta as shown; null without a baseline (D-09), '—' when it cannot be computed (D-05). */
  deltaText: string | null;
  /** The accessible comparison ('40 more than Tue 1 Dec'), '' without a numeric delta. */
  comparison: string;
};

function comparisonText(diff: number, absText: string, date: string): string {
  if (diff === 0) return recapCopy.exercise.same(date);
  return diff > 0 ? recapCopy.exercise.more(absText, date) : recapCopy.exercise.less(absText, date);
}

/**
 * The two figure cells of an exercise: working volume in whole kg and top-set e1RM to one decimal,
 * each against the exercise's as-of baseline. Deltas are computed from the displayed rounded values
 * (D-05). A bodyweight exercise with no bodyweight setting reads '—' for a zero figure, as the live
 * card does.
 */
function figuresOf(asOf: ExerciseAsOf): { volume: Figure; e1rm: Figure } {
  const { figures, baseline, bodyweightUnknown } = asOf;
  const unknownIfZero = (value: number | null) => (bodyweightUnknown && value === 0 ? null : value);
  const date = baseline === null ? '' : formatSessionDate(baseline.session.localDate);

  const volume = unknownIfZero(figures.volumeCentikg);
  const volumeKg = volume === null ? null : wholeKg(volume);
  const baseVolume = baseline === null ? null : unknownIfZero(baseline.figures.volumeCentikg);
  const volumeDiff =
    volumeKg === null || baseVolume === null || baseVolume === 0
      ? null
      : volumeKg - wholeKg(baseVolume);

  const tenths = unknownIfZero(figures.topE1rmTenths);
  const baseTenths = baseline === null ? null : unknownIfZero(baseline.figures.topE1rmTenths);
  const tenthsDiff = tenths === null || baseTenths === null ? null : tenths - baseTenths;

  return {
    volume: {
      valueText: volumeKg === null ? DASH : formatVolumeKg(volumeKg),
      deltaText: baseline === null ? null : formatSignedKg(volumeDiff),
      comparison:
        volumeDiff === null
          ? ''
          : comparisonText(volumeDiff, formatVolumeKg(Math.abs(volumeDiff)), date),
    },
    e1rm: {
      valueText: tenths === null ? DASH : formatTenths(tenths),
      deltaText:
        baseline === null
          ? null
          : tenths === null || baseTenths === null
            ? DASH
            : formatDeltaTenths(tenths, baseTenths),
      comparison:
        tenthsDiff === null
          ? ''
          : comparisonText(tenthsDiff, formatTenths(Math.abs(tenthsDiff)), date),
    },
  };
}

function FigureCell({ name, figure, caption }: { name: string; figure: Figure; caption: string }) {
  return (
    <Stack gap="1" role="group" aria-label={name}>
      <HStack align="baseline" gap="2" flexWrap="wrap" aria-hidden="true">
        <Heading as="p" fontFamily="heading" fontSize="20px" fontWeight="semibold">
          {figure.valueText}
        </Heading>
        {figure.deltaText === null ? null : (
          <Text fontSize="13px" fontWeight="semibold" color="fg" whiteSpace="nowrap">
            {figure.deltaText}
          </Text>
        )}
      </HStack>
      <Text fontSize="13px" color="fg.muted" aria-hidden="true">
        {caption}
      </Text>
    </Stack>
  );
}

/**
 * One exercise of the recap: its name (a link to the exercise's history, D-11) over the set grid.
 * The link is absent when the exercise row is missing. Read-only.
 */
export function RecapExerciseCard({ exercise }: { exercise: RecapExercise }) {
  const nameId = useId();
  const { card, loadType } = exercise;
  const name = card.exercise?.name;
  const { asOf } = exercise;
  const { volume, e1rm } = figuresOf(asOf);
  return (
    <Card.Root
      as="section"
      aria-labelledby={nameId}
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="0"
    >
      <Card.Body p="4" gap="2">
        {name === undefined ? (
          <Heading
            as="h3"
            id={nameId}
            fontFamily="heading"
            fontSize="20px"
            fontWeight="semibold"
            lineClamp="2"
            minH="12"
            display="flex"
            alignItems="center"
          >
            {sessionCopy.card.unknownExercise}
          </Heading>
        ) : (
          <HeaderLink
            href={exerciseHistoryPath(card.sessionExercise.exerciseId)}
            aria-label={statsCopy.e1rm.openHistory(name)}
            color="fg"
            minH="12"
            borderRadius="md"
            textDecoration="none"
            display="block"
            _hover={{ textDecoration: 'none' }}
            _active={{ bg: 'bg.muted' }}
            _focusVisible={{
              outline: '2px solid',
              outlineColor: 'accent.solid',
              outlineOffset: '2px',
            }}
          >
            <HStack gap="2" align="center" minH="12">
              <Heading
                as="h3"
                id={nameId}
                flex="1"
                minW="0"
                fontFamily="heading"
                fontSize="20px"
                fontWeight="semibold"
                lineClamp="2"
              >
                {name}
              </Heading>
              <ChevronRightIcon color="fg.subtle" />
            </HStack>
          </HeaderLink>
        )}
        <Stack gap="0">
          <HistorySetGridHeader />
          {card.sets.map((set, position) => (
            <RecapSetRow
              key={set.id}
              set={set}
              number={position + 1}
              loadType={loadType}
              tags={asOf.tags.get(set.id) ?? []}
            />
          ))}
        </Stack>
        <Grid
          templateColumns="repeat(2, minmax(0, 1fr))"
          columnGap="2"
          pt="2"
          borderTopWidth="1px"
          borderColor="border"
        >
          <FigureCell
            name={recapCopy.exercise.volumeName(volume.valueText, volume.comparison)}
            figure={volume}
            caption={recapCopy.exercise.volumeCaption}
          />
          <FigureCell
            name={recapCopy.exercise.e1rmName(e1rm.valueText, e1rm.comparison)}
            figure={e1rm}
            caption={recapCopy.exercise.e1rmCaption}
          />
        </Grid>
        <Text fontSize="13px" color="fg.muted">
          {asOf.baseline === null
            ? recapCopy.exercise.firstTime
            : recapCopy.exercise.vs(formatSessionDate(asOf.baseline.session.localDate))}
        </Text>
      </Card.Body>
    </Card.Root>
  );
}

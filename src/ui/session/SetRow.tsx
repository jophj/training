import { Box, Grid, Text, VisuallyHidden } from '@chakra-ui/react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { GridRow } from '../../domain/session/gridRows';
import { formatRir } from '../../domain/units';
import { CheckIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';

/**
 * The one column template of the set grid: SET, LAST, KG, REPS, RIR, then the 24px tail. Header and
 * rows share it, so every column change is a change to this constant only.
 */
export const SET_ROW_COLUMNS = '28px 80px minmax(0,1fr) 36px 32px 24px';

/** Column labels above the set rows. */
export function SetGridHeader() {
  return (
    <Grid templateColumns={SET_ROW_COLUMNS} columnGap="1" alignItems="center" aria-hidden="true">
      {[
        sessionCopy.card.columns.set,
        sessionCopy.card.columns.last,
        sessionCopy.card.columns.kg,
        sessionCopy.card.columns.reps,
        sessionCopy.card.columns.rir,
      ].map((text) => (
        <Text key={text} fontSize="13px" letterSpacing="0.08em" color="fg.muted">
          {text}
        </Text>
      ))}
      <Box w="24px" />
    </Grid>
  );
}

/** The LAST cell: last time's set with the same number on two lines, or empty. */
function LastCell({ last, loadType }: { last: SetEntry | null; loadType: LoadType }) {
  if (last === null) return <Box />;
  const load = formatLoad(loadType, last.weightCentikg);
  const rir = formatRir(last.rirHalves);
  const spoken = loadType === 'bodyweight' ? load : `${load} kg`;
  return (
    <Box fontSize="13px" lineHeight="1.5" color="fg.muted">
      <Text aria-hidden="true">{sessionCopy.card.lastLoadReps(load, last.reps)}</Text>
      <Text aria-hidden="true">{sessionCopy.card.lastRir(rir)}</Text>
      <VisuallyHidden>
        {sessionCopy.card.lastA11y(spoken, last.reps, rir, last.kind)}
      </VisuallyHidden>
    </Box>
  );
}

/** One row of the set grid. Not interactive: a logged set is corrected in History, not on this screen. */
export function SetRow({ row, loadType }: { row: GridRow; loadType: LoadType }) {
  const set = row.current;
  if (set === null) return null;
  return (
    <Grid
      as="li"
      templateColumns={SET_ROW_COLUMNS}
      columnGap="1"
      alignItems="center"
      minH="40px"
      fontFamily="heading"
      fontSize="16px"
      fontWeight="semibold"
    >
      <Text>{row.n}</Text>
      <LastCell last={row.last} loadType={loadType} />
      <Text>{formatLoad(loadType, set.weightCentikg)}</Text>
      <Text>{set.reps}</Text>
      <Text>{formatRir(set.rirHalves)}</Text>
      {set.kind === 'normal' ? (
        <CheckIcon color="accent.fg" label={sessionCopy.card.logged} />
      ) : (
        <Text fontFamily="body" fontSize="13px" fontWeight="normal" color="fg.muted">
          {sessionCopy.card.tags[set.kind]}
        </Text>
      )}
    </Grid>
  );
}

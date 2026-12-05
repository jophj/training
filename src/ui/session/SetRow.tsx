import { Box, Grid, Text } from '@chakra-ui/react';
import type { SetEntry } from '../../db/schema';
import { formatKg, formatRir } from '../../domain/units';
import { CheckIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';

/**
 * The one column template of the set grid: SET, KG, REPS, RIR, then the tag or check cell.
 * Phase 3 extends the grid by changing this constant only.
 */
export const SET_ROW_COLUMNS = '28px minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) auto';

/** Column labels above the set rows. */
export function SetGridHeader() {
  return (
    <Grid templateColumns={SET_ROW_COLUMNS} columnGap="2" alignItems="center" aria-hidden="true">
      {[
        sessionCopy.card.columns.set,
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

/** One logged set. Not interactive: a logged set is corrected in History, not on this screen. */
export function SetRow({ set }: { set: SetEntry }) {
  return (
    <Grid
      as="li"
      templateColumns={SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      minH="40px"
      fontFamily="heading"
      fontSize="16px"
      fontWeight="semibold"
    >
      <Text>{set.index + 1}</Text>
      <Text>{formatKg(set.weightCentikg)}</Text>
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

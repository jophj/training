import { Box, chakra, Grid, Text } from '@chakra-ui/react';
import type { LoadType, SetEntry } from '../../db/schema';
import { formatRir } from '../../domain/units';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';

/**
 * The one column template of the history set grid: SET, KG, REPS, RIR. No LAST column and no tail.
 * Header and rows share it, so every column change is a change to this constant only.
 */
export const HISTORY_SET_ROW_COLUMNS = '28px repeat(3, minmax(0, 1fr))';

/** Column labels above the set rows. */
export function HistorySetGridHeader() {
  return (
    <Grid
      templateColumns={HISTORY_SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      aria-hidden="true"
    >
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
    </Grid>
  );
}

export interface HistorySetRowProps {
  set: SetEntry;
  /** The set's number on its card, 1-based. */
  number: number;
  loadType: LoadType;
  onOpen: (set: SetEntry) => void;
}

/**
 * One past set as a 48px button that opens the Edit-set sheet. The name carries the whole set so a
 * screen reader hears it without the columns. `data-set-id` lets the sheet return focus to the row.
 */
export function HistorySetRow({ set, number, loadType, onOpen }: HistorySetRowProps) {
  const load = formatLoad(loadType, set.weightCentikg);
  const rir = formatRir(set.rirHalves);
  const marker = set.kind === 'normal' ? null : sessionCopy.card.markers[set.kind];
  return (
    <chakra.button
      type="button"
      data-set-id={set.id}
      onClick={() => onOpen(set)}
      aria-label={historyCopy.detail.setRowLabel(number, load, set.reps, rir, set.kind)}
      display="grid"
      gridTemplateColumns={HISTORY_SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      w="full"
      minH="48px"
      borderRadius="md"
      textAlign="left"
      cursor="pointer"
      touchAction="manipulation"
      _active={{ bg: 'bg.muted' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'accent.solid', outlineOffset: '-2px' }}
    >
      <Box fontFamily="body" aria-hidden="true">
        <Text fontSize="16px" color="fg.muted">
          {number}
        </Text>
        {marker === null ? null : (
          <Text fontSize="13px" fontWeight="600" color="fg.muted">
            {marker}
          </Text>
        )}
      </Box>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" aria-hidden="true">
        {load}
      </Text>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" aria-hidden="true">
        {set.reps}
      </Text>
      <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" aria-hidden="true">
        {rir}
      </Text>
    </chakra.button>
  );
}

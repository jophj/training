import { Box, Grid, HStack, Text } from '@chakra-ui/react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { RecordTagKind } from '../../domain/recap/exerciseAsOf';
import { formatRir } from '../../domain/units';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';
import { HISTORY_SET_ROW_COLUMNS } from './HistorySetRow';
import { RecordTag } from './RecordTag';

export interface RecapSetRowProps {
  set: SetEntry;
  /** The set's number on its card, 1-based. */
  number: number;
  loadType: LoadType;
  /** The records this set holds as of its session (D-04), 'bestE1rm' before 'heaviest'. */
  tags: readonly RecordTagKind[];
}

/**
 * One past set in the read-only recap: a grid row, not a button (editing lives in edit mode). The
 * group name carries the whole set so a screen reader hears it without the columns.
 */
export function RecapSetRow({ set, number, loadType, tags }: RecapSetRowProps) {
  const load = formatLoad(loadType, set.weightCentikg);
  const rir = formatRir(set.rirHalves);
  const marker = set.kind === 'normal' ? null : sessionCopy.card.markers[set.kind];
  return (
    <Grid
      role="group"
      templateColumns={HISTORY_SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      minH="40px"
      aria-label={recapCopy.setRow.label(
        number,
        load,
        set.reps,
        rir,
        set.kind,
        tags.map((tag) => recapCopy.setRow.tagSuffix[tag]).join(''),
      )}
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
      {tags.length === 0 ? null : (
        <Box gridColumn="2 / -1" pb="1" aria-hidden="true">
          <HStack gap="1" flexWrap="wrap">
            {tags.map((tag) => (
              <RecordTag key={tag} kind={tag} />
            ))}
          </HStack>
        </Box>
      )}
    </Grid>
  );
}

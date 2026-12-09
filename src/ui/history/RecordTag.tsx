import { Box } from '@chakra-ui/react';
import type { RecordTagKind } from '../../domain/recap/exerciseAsOf';
import { recapCopy } from '../copy/recap';

/**
 * A record tag on a recap set (D-04): neutral outlined text, no fill and no highlight colour. It is
 * decoration only; the set row's accessible name already carries the tag.
 */
export function RecordTag({ kind }: { kind: RecordTagKind }) {
  return (
    <Box
      display="inline-flex"
      alignItems="center"
      fontSize="13px"
      fontWeight="400"
      color="fg.muted"
      borderWidth="1px"
      borderColor="border.emphasized"
      borderRadius="md"
      px="2"
      py="0"
      minH="24px"
    >
      {recapCopy.tags[kind]}
    </Box>
  );
}

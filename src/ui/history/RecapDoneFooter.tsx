import { Box, Button } from '@chakra-ui/react';
import { recapCopy } from '../copy/recap';
import { insetBottom } from '../theme/insets';

/**
 * The footer of the just-finished recap: one full-width accent Done that goes to Train. It is the
 * non-scrolling third block under the scroller, so it stays in reach however long the session is,
 * and it carries the bottom inset. Nothing else lives here: no result, no praise (SC-3).
 */
export function RecapDoneFooter({ onDone }: { onDone: () => void }) {
  return (
    <Box
      as="footer"
      bg="bg"
      borderTopWidth="1px"
      borderColor="border"
      px="4"
      pt="2"
      pb={`calc(${insetBottom} + 16px)`}
    >
      <Button type="button" colorPalette="accent" size="2xl" w="full" onClick={onDone}>
        {recapCopy.done}
      </Button>
    </Box>
  );
}

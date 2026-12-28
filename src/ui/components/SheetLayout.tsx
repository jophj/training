import { Drawer } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { insetBottom } from '../theme/insets';

/**
 * The scrolling part of an auto-height bottom sheet: title and content. Together with SheetFooter
 * it keeps the buttons on screen when the sheet is taller than the viewport (landscape, an open
 * keyboard, enlarged text): the content scrolls and the footer stays.
 */
export function SheetBody({ children }: { children: ReactNode }) {
  return (
    <Drawer.Body
      display="flex"
      flexDirection="column"
      gap="4"
      px="4"
      pt="5"
      // Room for the focus ring of the last field inside the scroller.
      pb="1"
      minH="0"
      overflowY="auto"
      overscrollBehavior="contain"
      css={{ '& > *': { flexShrink: 0 } }}
    >
      {children}
    </Drawer.Body>
  );
}

/** The pinned button row of a bottom sheet. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <Drawer.Footer
      display="block"
      flexShrink="0"
      p="0"
      px="4"
      pt="3"
      pb={`max(${insetBottom}, 24px)`}
    >
      {children}
    </Drawer.Footer>
  );
}

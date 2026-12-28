import { Flex, Stack } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { useLocation } from 'wouter';
import { insetTop } from '../theme/insets';
import { activeTabPath, BottomNav } from './BottomNav';

export function TabLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return (
    <Flex direction="column" h="100dvh">
      <Stack
        // Each tab has its own scroller, so a tab never opens at the scroll offset of the last one.
        key={activeTabPath(location)}
        as="main"
        // Holds absolutely positioned descendants, so they never add to the document height.
        position="relative"
        flex="1"
        minH="0"
        overflowY="auto"
        gap="6"
        px="5"
        pt={insetTop}
        pb="5"
        // The scroller scrolls when the content is too tall; the blocks in it never shrink.
        css={{ '& > *': { flexShrink: 0 } }}
      >
        {children}
      </Stack>
      <BottomNav />
    </Flex>
  );
}

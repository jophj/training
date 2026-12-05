import { Flex, Stack } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { insetTop } from '../theme/insets';
import { BottomNav } from './BottomNav';

export function TabLayout({ children }: { children: ReactNode }) {
  return (
    <Flex direction="column" h="100dvh">
      <Stack as="main" flex="1" minH="0" overflowY="auto" gap="6" px="5" pt={insetTop} pb="5">
        {children}
      </Stack>
      <BottomNav />
    </Flex>
  );
}

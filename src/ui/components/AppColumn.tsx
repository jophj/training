import { Box } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { appColumnMaxW } from '../theme/layout';

// Wraps the whole app so every in-flow screen and the tab bar share one phone-width column;
// sheets are portalled and limited by the drawer recipe in system.ts.
export function AppColumn({ children }: { children: ReactNode }) {
  return (
    <Box
      maxW={appColumnMaxW}
      mx="auto"
      minH="100dvh"
      bg="bg"
      borderXWidth={{ base: '0', md: '1px' }}
      borderColor="border"
    >
      {children}
    </Box>
  );
}

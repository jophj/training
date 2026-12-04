import { Flex, Heading, Stack, Text } from '@chakra-ui/react';
import type { ReactNode } from 'react';
import { formatEyebrowDate } from '../../domain/time';

export interface ScreenHeaderProps {
  title: string;
  right?: ReactNode;
}

export function ScreenHeader({ title, right }: ScreenHeaderProps) {
  return (
    <Flex as="header" align="center" justify="space-between">
      <Stack gap="1">
        <Text fontSize="13px" color="fg.muted" textTransform="uppercase" letterSpacing="0.08em">
          {formatEyebrowDate(Date.now())}
        </Text>
        <Heading
          as="h1"
          fontFamily="heading"
          fontSize="34px"
          fontWeight="bold"
          letterSpacing="-0.02em"
          lineHeight="1.1"
        >
          {title}
        </Heading>
      </Stack>
      {right}
    </Flex>
  );
}

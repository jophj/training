import { Badge, Flex, Heading, HStack, Stack, Text } from '@chakra-ui/react';
import { formatEyebrowDate } from '../../domain/time';
import { shellCopy } from '../copy/shell';
import { SettingsLink } from './SettingsLink';

export interface ScreenHeaderProps {
  title: string;
}

export function ScreenHeader({ title }: ScreenHeaderProps) {
  const eyebrow = (
    <Text fontSize="13px" color="fg.muted" textTransform="uppercase" letterSpacing="0.08em">
      {formatEyebrowDate(Date.now())}
    </Text>
  );
  return (
    <Flex as="header" align="center" justify="space-between">
      <Stack gap="1">
        {/* __DEMO__ is false in the standard build, so the old markup is rendered unchanged. */}
        {__DEMO__ ? (
          <HStack gap="2">
            {eyebrow}
            <Badge colorPalette="accent" variant="subtle" size="sm">
              {__PR_NUMBER__
                ? shellCopy.demo.prLabel(__PR_NUMBER__, __PR_COMMIT__)
                : shellCopy.demo.label}
            </Badge>
          </HStack>
        ) : (
          eyebrow
        )}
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
      <SettingsLink />
    </Flex>
  );
}

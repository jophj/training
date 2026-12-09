import { Box, HStack, Stack, Text } from '@chakra-ui/react';

export interface MuscleBarRowProps {
  /** The visible group name. */
  label: string;
  /** The accessible name of the row group. */
  name: string;
  valueText: string;
  /** The delta column; the element is left out when undefined (the recap has none). */
  deltaText?: string;
  /** Bar fill, 0..100. */
  percent: number;
}

/**
 * One muscle row: label and figure over a bar. Shared by the Stats muscle card and the recap's
 * hard-sets card so the two never drift apart. Bars and figures are `fg` tones only.
 */
export function MuscleBarRow({ label, name, valueText, deltaText, percent }: MuscleBarRowProps) {
  return (
    <Stack role="group" aria-label={name} gap="1">
      <HStack justify="space-between" align="baseline" gap="2">
        <Text fontSize="16px" color="fg">
          {label}
        </Text>
        <HStack gap="2" align="baseline">
          <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" color="fg">
            {valueText}
          </Text>
          {deltaText !== undefined ? (
            <Text
              fontSize="13px"
              fontWeight="semibold"
              color="fg"
              minW="12"
              textAlign="end"
              whiteSpace="nowrap"
            >
              {deltaText}
            </Text>
          ) : null}
        </HStack>
      </HStack>
      <Box aria-hidden="true" h="2" borderRadius="full" bg="bg.muted" overflow="hidden">
        <Box h="full" borderRadius="full" bg="fg.muted" style={{ width: `${percent}%` }} />
      </Box>
    </Stack>
  );
}

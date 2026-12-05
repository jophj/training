import { Box } from '@chakra-ui/react';
import { barFractions } from '../../domain/stats/volume';

const TRACK_HEIGHT = { lg: '16px', sm: '8px' } as const;
const OVERHANG = '4px';

/** A fraction as a percentage with at most two decimals ("87.5%"), for the inline geometry. */
function percent(fraction: number): string {
  return `${Number((fraction * 100).toFixed(2))}%`;
}

/**
 * The bar shared by the session volume card (lg, 16px) and the exercise cards (sm, 8px): a lime
 * fill for this session's total and a 2px marker at last time's total. Up to 114% of last time the
 * marker is fixed at 87.5% of the track; beyond that the fill is full and the marker moves left.
 * No colour change and no transition at any total. Purely visual (aria-hidden): the numbers next
 * to it are the accessible content.
 */
export function VolumeBar({
  lastCentikg,
  currentCentikg,
  size,
}: {
  lastCentikg: number;
  currentCentikg: number;
  size: 'lg' | 'sm';
}) {
  const { fill, marker } = barFractions(lastCentikg, currentCentikg);
  return (
    <Box
      aria-hidden="true"
      position="relative"
      h={TRACK_HEIGHT[size]}
      borderRadius="full"
      bg="bg.emphasized"
    >
      <Box
        data-testid="volume-bar-fill"
        position="absolute"
        top="0"
        left="0"
        h="full"
        borderRadius="full"
        bg="accent.solid"
        style={{ width: percent(fill) }}
      />
      <Box
        data-testid="volume-bar-marker"
        position="absolute"
        top={`-${OVERHANG}`}
        bottom={`-${OVERHANG}`}
        w="2px"
        bg="fg"
        style={{ left: percent(marker) }}
      />
    </Box>
  );
}

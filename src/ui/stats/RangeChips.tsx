import { SegmentGroup, VisuallyHidden } from '@chakra-ui/react';
import { RANGE_IDS, type RangeId } from '../../domain/stats/weeks';
import { statsCopy } from '../copy/stats';

export interface RangeChipsProps {
  value: RangeId;
  onChange: (range: RangeId) => void;
}

function isRangeId(value: string): value is RangeId {
  return (RANGE_IDS as readonly string[]).includes(value);
}

/**
 * The Stats range control (D-28): a full-width segmented control of 4w, 12w, 6m and 1y. It changes
 * in-memory view state only, so it never navigates and adds no history entry.
 */
export function RangeChips({ value, onChange }: RangeChipsProps) {
  return (
    <SegmentGroup.Root
      value={value}
      onValueChange={(details) => {
        if (details.value && isRangeId(details.value)) onChange(details.value);
      }}
      aria-label={statsCopy.range.group}
      display="flex"
      w="full"
      bg="bg.panel"
      p="1"
      borderRadius="16px"
    >
      <SegmentGroup.Indicator />
      {RANGE_IDS.map((id) => (
        <SegmentGroup.Item
          key={id}
          value={id}
          flex="1"
          h="12"
          borderRadius="12px"
          cursor="pointer"
          color="fg.muted"
          _checked={{
            color: 'fg',
            bg: 'bg.muted',
            borderWidth: '1px',
            borderColor: 'border.emphasized',
          }}
        >
          <SegmentGroup.ItemText fontSize="16px" fontWeight="semibold">
            <span aria-hidden="true">{statsCopy.range.short[id]}</span>
            <VisuallyHidden>{statsCopy.range.long[id]}</VisuallyHidden>
          </SegmentGroup.ItemText>
          <SegmentGroup.ItemHiddenInput />
        </SegmentGroup.Item>
      ))}
    </SegmentGroup.Root>
  );
}

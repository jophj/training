import { SegmentGroup } from '@chakra-ui/react';
import { useLocation } from 'wouter';
import { workoutsCopy } from '../copy/workouts';

export type WorkoutsView = 'saved' | 'history';

const VIEWS: readonly { value: WorkoutsView; label: string }[] = [
  { value: 'saved', label: workoutsCopy.segments.saved },
  { value: 'history', label: workoutsCopy.segments.history },
];

/**
 * The Saved / History switch under the Workouts header. The value follows the route, and a change
 * navigates with replace, so Android Back leaves the tab instead of stepping between the two
 * segments (D-39).
 */
export function WorkoutsSegments({ value }: { value: WorkoutsView }) {
  const [, navigate] = useLocation();

  return (
    <SegmentGroup.Root
      value={value}
      onValueChange={(details) => {
        if (!details.value || details.value === value) return;
        navigate(details.value === 'history' ? '/history' : '/workouts', { replace: true });
      }}
      aria-label={workoutsCopy.segments.label}
      display="flex"
      w="full"
      size="lg"
    >
      <SegmentGroup.Indicator />
      {VIEWS.map((view) => (
        <SegmentGroup.Item key={view.value} value={view.value} flex="1" h="12" cursor="pointer">
          <SegmentGroup.ItemText fontSize="16px">{view.label}</SegmentGroup.ItemText>
          <SegmentGroup.ItemHiddenInput />
        </SegmentGroup.Item>
      ))}
    </SegmentGroup.Root>
  );
}

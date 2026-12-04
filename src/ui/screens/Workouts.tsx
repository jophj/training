import { Text } from '@chakra-ui/react';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { shellCopy } from '../copy/shell';

export function Workouts() {
  return (
    <>
      <ScreenHeader title={shellCopy.workouts.title} />
      <SectionCard>
        <Text fontSize="14px" color="fg.muted">
          {shellCopy.workouts.empty}
        </Text>
      </SectionCard>
    </>
  );
}

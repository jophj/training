import { Text } from '@chakra-ui/react';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { shellCopy } from '../copy/shell';

export function Stats() {
  return (
    <>
      <ScreenHeader title={shellCopy.stats.title} />
      <SectionCard>
        <Text fontSize="14px" color="fg.muted">
          {shellCopy.stats.empty}
        </Text>
      </SectionCard>
    </>
  );
}

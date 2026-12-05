import { Stack, Text } from '@chakra-ui/react';
import { useMemo } from 'react';
import { weeklyVolume } from '../../domain/stats/weeklyVolume';
import { localDay } from '../../domain/time';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { shellCopy } from '../copy/shell';
import { statsCopy } from '../copy/stats';
import { useStats } from '../hooks/useStats';
import { WeeklyVolumeCard } from '../stats/WeeklyVolumeCard';

export function Stats() {
  // 05-04 swaps in the useToday hook (day rollover) and the range store.
  const state = useStats('12w', localDay(new Date()));
  const figures = useMemo(
    () => (typeof state === 'object' && state.kind === 'ready' ? weeklyVolume(state.base) : null),
    [state],
  );

  let body = null;
  if (typeof state === 'object') {
    if (state.kind === 'error') {
      body = (
        <SectionCard>
          <Text fontSize="14px" color="fg.muted">
            {statsCopy.error}
          </Text>
        </SectionCard>
      );
    } else if (state.base.firstFinishedDate === null) {
      body = (
        <SectionCard>
          <Text fontSize="14px" color="fg.muted">
            {shellCopy.stats.empty}
          </Text>
        </SectionCard>
      );
    } else if (figures !== null) {
      body = (
        <Stack gap="4">
          <WeeklyVolumeCard figures={figures} range="12w" today={state.base.today} />
        </Stack>
      );
    }
  }

  return (
    <>
      <ScreenHeader title={shellCopy.stats.title} />
      {body}
    </>
  );
}

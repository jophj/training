import { Stack, Text } from '@chakra-ui/react';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { weeklyVolume } from '../../domain/stats/weeklyVolume';
import { ScreenHeader } from '../components/ScreenHeader';
import { SectionCard } from '../components/SectionCard';
import { shellCopy } from '../copy/shell';
import { statsCopy } from '../copy/stats';
import { useStats } from '../hooks/useStats';
import { useToday } from '../hooks/useToday';
import { AttendanceCard } from '../stats/AttendanceCard';
import { AvgRirCard } from '../stats/AvgRirCard';
import { E1rmCard } from '../stats/E1rmCard';
import { MuscleGroupCard } from '../stats/MuscleGroupCard';
import { RangeChips } from '../stats/RangeChips';
import { useStatsSettings } from '../stats/useStatsSettings';
import { readStatsScroll, saveStatsScroll, setStatsRange, useStatsView } from '../stats/viewState';
import { WeeklyVolumeCard } from '../stats/WeeklyVolumeCard';

export function Stats() {
  const { range } = useStatsView();
  const today = useToday();
  const state = useStats(range, today);
  // The two settings are a separate live query: saving one never re-runs the stats input query.
  const settings = useStatsSettings();
  const figures = useMemo(
    () => (typeof state === 'object' && state.kind === 'ready' ? weeklyVolume(state.base) : null),
    [state],
  );

  // The scroller is the tab layout's `main`; the view store remembers its offset (D-29).
  const contentRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  useLayoutEffect(() => {
    const scroller = contentRef.current?.closest('main');
    if (!scroller) return;
    const onScroll = () => saveStatsScroll(scroller.scrollTop);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      const top = scroller.scrollTop;
      scroller.removeEventListener('scroll', onScroll);
      saveStatsScroll(top);
    };
  }, []);

  let chips = false;
  let body = null;
  if (typeof state === 'object') {
    if (state.kind === 'error') {
      chips = true;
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
    } else if (figures !== null && settings !== undefined) {
      chips = true;
      body = (
        <Stack gap="4">
          <WeeklyVolumeCard
            figures={figures}
            range={state.base.range.id}
            today={state.base.today}
          />
          <E1rmCard base={state.base} range={state.base.range.id} />
          <MuscleGroupCard base={state.base} range={state.base.range.id} settings={settings} />
          <AvgRirCard base={state.base} range={state.base.range.id} />
          <AttendanceCard base={state.base} range={state.base.range.id} settings={settings} />
        </Stack>
      );
    }
  }

  // Restore only once the body is on screen: the stats answer and the settings answer are separate
  // queries, and a restore spent before the cards exist clamps to the top.
  const bodyReady = body !== null;
  useLayoutEffect(() => {
    if (restored.current || !bodyReady) return;
    restored.current = true;
    const scroller = contentRef.current?.closest('main');
    if (scroller) scroller.scrollTop = readStatsScroll();
  }, [bodyReady]);

  return (
    <Stack ref={contentRef} gap="6">
      <ScreenHeader title={shellCopy.stats.title} />
      {chips ? <RangeChips value={range} onChange={setStatsRange} /> : null}
      {body}
    </Stack>
  );
}

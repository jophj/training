import { Stack, Text } from '@chakra-ui/react';
import type { LoadType, SetEntry } from '../../db/schema';
import { formatTenths } from '../../domain/stats/e1rm';
import type { ExerciseBests, ExerciseTrend } from '../../domain/stats/exerciseHistory';
import { wholeKg } from '../../domain/stats/volume';
import { formatRir } from '../../domain/units';
import { exerciseHistoryCopy } from '../copy/exerciseHistory';
import { formatSetText } from '../copy/stats';
import { formatLoad, formatSessionDate, formatVolumeKg } from '../copy/volume';
import { StatCard } from './StatCard';

export interface BestSetsCardProps {
  trend: ExerciseTrend;
  bests: ExerciseBests;
  loadType: LoadType;
}

type Row = { key: string; label: string; value: string; detail: string };

/**
 * HIST-03: the best e1RM, the heaviest set and the session of largest volume of one exercise. Rows
 * are plain text and never interactive; a new best is marked by nothing (D-09). The card is
 * omitted when no row qualifies (an exercise with only warm-ups).
 */
export function BestSetsCard({ trend, bests, loadType }: BestSetsCardProps) {
  const copy = exerciseHistoryCopy.best;
  const setText = (set: SetEntry) =>
    formatSetText(formatLoad(loadType, set.weightCentikg), set.reps, formatRir(set.rirHalves));

  const rows: Row[] = [];
  if (trend.best !== null) {
    rows.push({
      key: 'e1rm',
      label: copy.bestE1rm,
      value: copy.kg(formatTenths(trend.best.top.tenths)),
      detail: copy.detail(
        setText(trend.best.top.set),
        formatSessionDate(trend.best.session.localDate),
      ),
    });
  }
  if (bests.heaviest !== null) {
    rows.push({
      key: 'heaviest',
      label: copy.heaviest,
      value: setText(bests.heaviest.set),
      detail: formatSessionDate(bests.heaviest.view.session.localDate),
    });
  }
  if (bests.bestVolume !== null) {
    rows.push({
      key: 'volume',
      label: copy.bestVolume,
      value: copy.kg(formatVolumeKg(wholeKg(bests.bestVolume.volumeCentikg))),
      detail: formatSessionDate(bests.bestVolume.session.localDate),
    });
  }
  if (rows.length === 0) return null;

  return (
    <StatCard title={copy.title}>
      <Stack gap="0">
        {rows.map((row, position) => (
          <Stack
            key={row.key}
            gap="1"
            py="2"
            borderTopWidth={position === 0 ? '0' : '1px'}
            borderColor="border.muted"
          >
            <Text fontSize="13px" color="fg.muted">
              {row.label}
            </Text>
            <Text fontFamily="heading" fontSize="16px" fontWeight="semibold" color="fg">
              {row.value}
            </Text>
            <Text fontSize="13px" color="fg.muted">
              {row.detail}
            </Text>
          </Stack>
        ))}
      </Stack>
    </StatCard>
  );
}

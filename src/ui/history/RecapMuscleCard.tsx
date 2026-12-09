import { Stack } from '@chakra-ui/react';
import type { SessionMuscleRow } from '../../domain/recap/muscleSession';
import { formatRir } from '../../domain/units';
import { muscleGroupLabel } from '../copy/muscleGroups';
import { recapCopy } from '../copy/recap';
import { MuscleBarRow } from '../stats/MuscleBarRow';
import { StatCard } from '../stats/StatCard';

export interface RecapMuscleCardProps {
  rows: readonly SessionMuscleRow[];
  /** The hard-set threshold in force now, in half-RIR (D-02); names the caption. */
  maxRirHalves: number;
}

/**
 * D-01 / D-02: hard sets per muscle group trained in this session, with the Phase 5 bars scaled to
 * the session's largest value. No delta, no segment control and no threshold button: the threshold
 * lives in Stats settings and the caption names it.
 */
export function RecapMuscleCard({ rows, maxRirHalves }: RecapMuscleCardProps) {
  const copy = recapCopy.muscle;
  const largest = rows.reduce((top, row) => Math.max(top, row.hardSets), 0);
  return (
    <StatCard title={copy.title} caption={copy.caption(formatRir(maxRirHalves))}>
      <Stack gap="4">
        {rows.map((row) => {
          const label = muscleGroupLabel(row.group);
          return (
            <MuscleBarRow
              key={row.group}
              label={label}
              name={copy.rowLabel(label, row.hardSets)}
              valueText={String(row.hardSets)}
              percent={largest > 0 ? (row.hardSets / largest) * 100 : 0}
            />
          );
        })}
      </Stack>
    </StatCard>
  );
}

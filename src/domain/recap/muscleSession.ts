import type { SessionCard } from '../../db/sessionRepo';
import { isHardSet } from '../stats/hardSets';
import { GROUP_ORDER, groupOf, type MuscleGroup } from '../stats/muscleGroups';
import { isCountableSet } from '../stats/statsBase';

// D-01 / D-02: the hard sets of one session by muscle group. Pure. It reads the threshold the
// caller passes in (the setting as it stands now, not as it stood at the session), and applies the
// same hard-set rule and group table as the Stats muscle card.

export type SessionMuscleRow = {
  group: MuscleGroup;
  hardSets: number;
};

/**
 * One row per group trained in the session, in Phase 5's fixed order with 'other' last and only
 * when present. A group is trained when it has a countable working set (A3), so a trained group
 * with no hard set is listed with 0. A card whose exercise row is missing counts under 'other'.
 */
export function sessionMuscleRows(
  cards: readonly Pick<SessionCard, 'exercise' | 'sets'>[],
  maxRirHalves: number,
): SessionMuscleRow[] {
  const hardSets = new Map<MuscleGroup, number>();
  for (const card of cards) {
    const group = groupOf(card.exercise?.primaryMuscle);
    for (const set of card.sets) {
      if (!isCountableSet(set)) continue;
      hardSets.set(group, (hardSets.get(group) ?? 0) + (isHardSet(set, maxRirHalves) ? 1 : 0));
    }
  }
  const order: readonly MuscleGroup[] = [...GROUP_ORDER, 'other'];
  return order.flatMap((group) => {
    const count = hardSets.get(group);
    return count === undefined ? [] : [{ group, hardSets: count }];
  });
}

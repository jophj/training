import type { SetEntry, TrainingDb } from './schema';

// RED stub: signature only, no behaviour yet.
export async function lastTimeSets(
  _database: TrainingDb,
  _exerciseId: string,
  _excludeSessionId: string,
): Promise<SetEntry[]> {
  return [{} as SetEntry];
}

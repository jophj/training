import { BUNDLED_EXERCISES } from '../domain/exercises/bundled.generated';
import type { SearchDoc } from '../domain/exercises/search';
import type { TrainingDb } from './schema';

/** The newest finished session's top set for an exercise, and when it was done. */
export type DoneBefore = { lastDoneAt: number; topSet: { weightCentikg: number; reps: number } };

/** Stub: filled in by the GREEN step. */
export async function loadDoneBefore(_database: TrainingDb): Promise<Map<string, DoneBefore>> {
  return new Map();
}

const bundledBySourceId = new Map(BUNDLED_EXERCISES.map((entry) => [entry.id, entry]));

/**
 * The searchable form of every non-archived exercise. Aliases and the ranking boost of a bundled
 * row come from the generated catalogue (by sourceId); custom rows have none and boost 1.
 */
export async function loadSearchDocs(database: TrainingDb): Promise<SearchDoc[]> {
  const rows = await database.exercises.toArray();
  const docs: SearchDoc[] = [];
  for (const row of rows) {
    if (row.archivedAt !== null) continue;
    const entry =
      row.source === 'bundled' && row.sourceId !== null
        ? bundledBySourceId.get(row.sourceId)
        : undefined;
    docs.push({
      id: row.id,
      name: row.name,
      nameKey: row.nameKey,
      aliases: entry?.aliases ?? [],
      boost: entry?.boost ?? 1,
      equipment: row.equipment,
      primaryMuscle: row.primaryMuscle,
      source: row.source,
    });
  }
  return docs;
}

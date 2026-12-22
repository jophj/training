import { BUNDLED_EXERCISES } from '../domain/exercises/bundled.generated';
import type { SearchDoc } from '../domain/exercises/search';
import type { Exercise, Session, SetEntry, TrainingDb } from './schema';

/** The newest finished session's top set for an exercise, and when it was done. */
export type DoneBefore = { lastDoneAt: number; topSet: { weightCentikg: number; reps: number } };

function newerThan(a: Session, b: Session): boolean {
  return a.startedAt > b.startedAt || (a.startedAt === b.startedAt && a.id > b.id);
}

/** Heaviest set, ties by more reps. */
function heaviest(sets: readonly SetEntry[]): SetEntry | undefined {
  let best: SetEntry | undefined;
  for (const entry of sets) {
    if (
      best === undefined ||
      entry.weightCentikg > best.weightCentikg ||
      (entry.weightCentikg === best.weightCentikg && entry.reps > best.reps)
    ) {
      best = entry;
    }
  }
  return best;
}

/**
 * For every exercise with sets in a finished session: the top set of the newest finished session
 * that contains it (heaviest non-warm-up set, ties by more reps; only warm-ups gives the heaviest
 * warm-up) and the time of that exercise's last set in that session. Active sessions are ignored.
 */
export async function loadDoneBefore(database: TrainingDb): Promise<Map<string, DoneBefore>> {
  const finished = await database.sessions.where('status').equals('finished').toArray();
  const sessionsById = new Map(finished.map((entry) => [entry.id, entry]));
  const newest = new Map<string, { session: Session; sets: SetEntry[] }>();
  await database.sets.each((entry) => {
    const owner = sessionsById.get(entry.sessionId);
    if (!owner) return;
    const current = newest.get(entry.exerciseId);
    if (current === undefined || newerThan(owner, current.session)) {
      newest.set(entry.exerciseId, { session: owner, sets: [entry] });
    } else if (current.session.id === owner.id) {
      current.sets.push(entry);
    }
  });

  const result = new Map<string, DoneBefore>();
  for (const [exerciseId, { sets }] of newest) {
    const working = sets.filter((entry) => entry.kind !== 'warmup');
    const top = heaviest(working.length > 0 ? working : sets);
    if (top === undefined) continue;
    result.set(exerciseId, {
      lastDoneAt: Math.max(...sets.map((entry) => entry.loggedAt)),
      topSet: { weightCentikg: top.weightCentikg, reps: top.reps },
    });
  }
  return result;
}

/** Every non-archived custom exercise, ordered by name ignoring case. */
export async function loadCustomExercises(database: TrainingDb): Promise<Exercise[]> {
  const rows = await database.exercises.where('source').equals('custom').toArray();
  return rows.filter((row) => row.archivedAt === null).sort((a, b) => a.name.localeCompare(b.name));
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
      loadType: row.loadType,
      source: row.source,
    });
  }
  return docs;
}

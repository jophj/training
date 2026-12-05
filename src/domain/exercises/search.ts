import MiniSearch from 'minisearch';
import { normalizeKey } from '../keys';

/** One searchable exercise: its names, ranking boost and the facts a result row shows. */
export type SearchDoc = {
  id: string;
  name: string;
  nameKey: string;
  aliases: readonly string[];
  boost: number;
  equipment: string | null;
  primaryMuscle: string;
  source: 'bundled' | 'custom';
};

type IndexedDoc = { id: string; name: string; alias: string };

export type ExerciseIndex = {
  index: MiniSearch<IndexedDoc>;
  boosts: ReadonlyMap<string, number>;
};

/** Split on whitespace, hyphen, underscore, slash, parentheses, comma and period. */
function tokenize(text: string): string[] {
  return text.split(/[\s\-_/(),.]+/).filter(Boolean);
}

function processTerm(term: string): string {
  return term.normalize('NFKC').toLowerCase();
}

function fuzzyFor(term: string): number | false {
  if (term.length >= 5) return 0.4;
  if (term.length === 4) return 0.25;
  return false;
}

/** Builds the in-memory index (synchronous; about 2 ms for the bundled catalogue). */
export function createExerciseIndex(docs: readonly SearchDoc[]): ExerciseIndex {
  const index = new MiniSearch<IndexedDoc>({
    fields: ['name', 'alias'],
    storeFields: ['id'],
    tokenize,
    processTerm,
  });
  index.addAll(docs.map((doc) => ({ id: doc.id, name: doc.name, alias: doc.aliases.join(' ') })));
  return { index, boosts: new Map(docs.map((doc) => [doc.id, doc.boost])) };
}

/**
 * Ranked exercise ids for a typed query. The query is normalized with normalizeKey (so case and
 * surrounding whitespace do not matter); an empty query returns no ids. Terms match as a prefix,
 * long terms also fuzzily, and every term must match.
 */
export function searchExercises(index: ExerciseIndex, query: string): string[] {
  const key = normalizeKey(query);
  if (key === '') return [];
  const hits = index.index.search(key, {
    prefix: true,
    fuzzy: fuzzyFor,
    combineWith: 'AND',
    boost: { name: 4, alias: 1 },
    boostDocument: (id) => index.boosts.get(id) ?? 1,
  });
  return hits.map((hit) => String(hit.id));
}

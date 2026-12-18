import MiniSearch from 'minisearch';
import type { DoneBefore } from '../../db/exerciseRepo';
import type { LoadType } from '../../db/schema';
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
  loadType: LoadType;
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

export type ResultRow = {
  doc: SearchDoc;
  doneBefore: DoneBefore | null;
  highlight: Array<[number, number]>;
};

/** Most rows in the Done before section. */
export const DONE_BEFORE_LIMIT = 8;
/** Most rows in the Exercise database section. */
export const DATABASE_LIMIT = 30;

/**
 * Character ranges [start, end) of `name` that the typed words match as a prefix of one of its
 * words (case-insensitive). Each typed word marks the first not-yet-marked name word it prefixes;
 * fuzzy and alias matches mark nothing. Ranges are in name order.
 */
export function highlightRanges(name: string, query: string): Array<[number, number]> {
  const lowered = name.toLowerCase();
  // A case fold that changes the length would shift every offset: mark nothing rather than lie.
  if (lowered.length !== name.length) return [];
  const words: Array<{ start: number; text: string }> = [];
  for (const match of lowered.matchAll(/[^\s\-_/(),.]+/g)) {
    words.push({ start: match.index ?? 0, text: match[0] });
  }
  const used = new Set<number>();
  const ranges: Array<[number, number]> = [];
  for (const term of tokenize(normalizeKey(query))) {
    const position = words.findIndex(
      (word, at) => !used.has(at) && word.text.startsWith(term.normalize('NFKC')),
    );
    if (position === -1) continue;
    used.add(position);
    const start = words[position]?.start ?? 0;
    ranges.push([start, start + term.length]);
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}

/**
 * Whether the search offers "Create": the query is not empty and no result has the same
 * normalized name (fuzzy search nearly always returns something, so a zero-hit rule would hide it).
 */
export function shouldOfferCreate(query: string, rows: readonly { doc: SearchDoc }[]): boolean {
  const key = normalizeKey(query);
  if (key === '') return false;
  return !rows.some((row) => row.doc.nameKey === key);
}

/**
 * Splits ranked ids into the two sections. Exercises done before (in search rank order, or most
 * recently done first for an empty query) fill Done before up to 8 rows; the rest of the ranked
 * ids fill the database section up to 30. An empty query lists only Done before.
 */
export function partitionResults(input: {
  query: string;
  rankedIds: readonly string[];
  docs: readonly SearchDoc[];
  doneBefore: ReadonlyMap<string, DoneBefore>;
}): { doneBefore: ResultRow[]; database: ResultRow[]; showCreate: boolean } {
  const { query, rankedIds, docs, doneBefore } = input;
  const byId = new Map(docs.map((doc) => [doc.id, doc]));
  const row = (doc: SearchDoc): ResultRow => ({
    doc,
    doneBefore: doneBefore.get(doc.id) ?? null,
    highlight: highlightRanges(doc.name, query),
  });

  if (normalizeKey(query) === '') {
    const history = docs
      .filter((doc) => doneBefore.has(doc.id))
      .sort(
        (a, b) => (doneBefore.get(b.id)?.lastDoneAt ?? 0) - (doneBefore.get(a.id)?.lastDoneAt ?? 0),
      )
      .slice(0, DONE_BEFORE_LIMIT);
    return { doneBefore: history.map(row), database: [], showCreate: false };
  }

  const ranked: SearchDoc[] = [];
  for (const id of rankedIds) {
    const doc = byId.get(id);
    if (doc) ranked.push(doc);
  }
  const seen = ranked.filter((doc) => doneBefore.has(doc.id)).slice(0, DONE_BEFORE_LIMIT);
  const shown = new Set(seen.map((doc) => doc.id));
  // A done-before exercise beyond the 8 shown stays findable in the database section.
  const rest = ranked.filter((doc) => !shown.has(doc.id));
  // The Create rule looks at every ranked result, not only the capped rows.
  return {
    doneBefore: seen.map(row),
    database: rest.slice(0, DATABASE_LIMIT).map(row),
    showCreate: shouldOfferCreate(
      query,
      ranked.map((doc) => ({ doc })),
    ),
  };
}

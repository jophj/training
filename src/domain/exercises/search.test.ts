import { afterEach, describe, expect, it } from 'vitest';
import { seedBundledExercises } from '../../app/commands/seedExercises';
import { type DoneBefore, loadSearchDocs } from '../../db/exerciseRepo';
import { createDb, type TrainingDb } from '../../db/schema';
import { normalizeKey } from '../keys';
import { BUNDLED_EXERCISES } from './bundled.generated';
import {
  createExerciseIndex,
  highlightRanges,
  partitionResults,
  type SearchDoc,
  searchExercises,
  shouldOfferCreate,
} from './search';

const opened: TrainingDb[] = [];

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function seededIndex() {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  await seedBundledExercises(database);
  return createExerciseIndex(await loadSearchDocs(database));
}

function bundledDocs(): SearchDoc[] {
  return BUNDLED_EXERCISES.map((entry) => ({
    id: `bundled:${entry.id}`,
    name: entry.name,
    nameKey: normalizeKey(entry.name),
    aliases: entry.aliases,
    boost: entry.boost,
    equipment: entry.equipment,
    primaryMuscle: entry.primaryMuscle,
    loadType: entry.equipment === 'body only' ? 'bodyweight' : 'external',
    source: 'bundled' as const,
  }));
}

const BUNDLED_INDEX = createExerciseIndex(bundledDocs());
const NAME_BY_ID = new Map(bundledDocs().map((entry) => [entry.id, entry.name]));

function top(query: string, count: number): string[] {
  return searchExercises(BUNDLED_INDEX, query).slice(0, count);
}

describe('exercise search over a seeded database', () => {
  it("puts Barbell Bench Press in the top 3 for 'bench'", async () => {
    const index = await seededIndex();

    const ids = searchExercises(index, 'bench');

    expect(ids.slice(0, 3)).toContain('bundled:Barbell_Bench_Press_-_Medium_Grip');
  });

  it('returns no ids for an empty query', async () => {
    const index = await seededIndex();

    expect(searchExercises(index, '   ')).toEqual([]);
  });
});

describe('exercise ranking fixtures (EXER-02, SESS-01)', () => {
  it("'bench' has Barbell Bench Press in the top 3", () => {
    expect(top('bench', 3)).toContain('bundled:Barbell_Bench_Press_-_Medium_Grip');
  });

  it("the typo 'benhc press' has Barbell Bench Press in the top 3", () => {
    expect(top('benhc press', 3)).toContain('bundled:Barbell_Bench_Press_-_Medium_Grip');
  });

  it("'db press' has a dumbbell press in the top 3", () => {
    const names = top('db press', 3).map((id) => NAME_BY_ID.get(id) ?? '');
    expect(names.some((name) => /dumbbell/i.test(name) && /press/i.test(name))).toBe(true);
  });

  it("'ohp' has Barbell Overhead Press or Barbell Shoulder Press in the top 3", () => {
    const ids = top('ohp', 3);
    const found =
      ids.includes('bundled:Standing_Military_Press') ||
      ids.includes('bundled:Barbell_Shoulder_Press');
    expect(found).toBe(true);
  });

  it("'rdl' has Romanian Deadlift first", () => {
    expect(top('rdl', 1)).toEqual(['bundled:Romanian_Deadlift']);
  });

  it("'squat' has Barbell Back Squat in the top 3", () => {
    expect(top('squat', 3)).toContain('bundled:Barbell_Squat');
  });

  it("'pullup' has Pull-Up in the top 3", () => {
    expect(top('pullup', 3)).toContain('bundled:Pullups');
  });

  it("'incl' returns names starting with Incline at the top", () => {
    const names = top('incl', 3).map((id) => NAME_BY_ID.get(id) ?? '');
    expect(names.some((name) => name.startsWith('Incline'))).toBe(true);
  });

  it("ranks '  BENCH  ' exactly like 'bench'", () => {
    expect(searchExercises(BUNDLED_INDEX, '  BENCH  ')).toEqual(
      searchExercises(BUNDLED_INDEX, 'bench'),
    );
  });

  it('finds nothing for a query that matches no word', () => {
    expect(searchExercises(BUNDLED_INDEX, 'zzzzqqqq')).toEqual([]);
  });
});

function doc(id: string, name: string, overrides: Partial<SearchDoc> = {}): SearchDoc {
  return {
    id,
    name,
    nameKey: normalizeKey(name),
    aliases: [],
    boost: 1,
    equipment: null,
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    ...overrides,
  };
}

function done(lastDoneAt: number, weightCentikg = 10000, reps = 5): DoneBefore {
  return { lastDoneAt, topSet: { weightCentikg, reps } };
}

describe('partitionResults', () => {
  const docs = [
    doc('a', 'Bench Press'),
    doc('b', 'Bench Dips'),
    doc('c', 'Incline Bench'),
    doc('d', 'Squat'),
  ];

  it('puts exercises done before above the database, each in search rank order', () => {
    const result = partitionResults({
      query: 'bench',
      rankedIds: ['a', 'b', 'c'],
      docs,
      doneBefore: new Map([
        ['c', done(5)],
        ['b', done(9)],
      ]),
    });

    expect(result.doneBefore.map((row) => row.doc.id).join(',')).toBe('b,c');
    expect(result.database.map((row) => row.doc.id).join(',')).toBe('a');
    expect(result.doneBefore[0]?.doneBefore?.lastDoneAt).toBe(9);
    expect(result.database[0]?.doneBefore).toBeNull();
  });

  it('caps done-before at 8 rows and the database at 30', () => {
    const many = Array.from({ length: 50 }, (_, index) => doc(`x${index}`, `Move ${index}`));
    const ranked = many.map((entry) => entry.id);
    const history = new Map(ranked.slice(0, 12).map((id, index) => [id, done(index)]));

    const result = partitionResults({
      query: 'move',
      rankedIds: ranked,
      docs: many,
      doneBefore: history,
    });

    expect(result.doneBefore).toHaveLength(8);
    expect(result.database).toHaveLength(30);
  });

  it('with an empty query lists only done-before, most recent first, and no database rows', () => {
    const result = partitionResults({
      query: '   ',
      rankedIds: [],
      docs,
      doneBefore: new Map([
        ['a', done(100)],
        ['d', done(300)],
        ['c', done(200)],
      ]),
    });

    expect(result.doneBefore.map((row) => row.doc.id).join(',')).toBe('d,c,a');
    expect(result.database).toHaveLength(0);
    expect(result.showCreate).toBe(false);
  });

  it('skips ranked ids that have no doc', () => {
    const result = partitionResults({
      query: 'bench',
      rankedIds: ['gone', 'a'],
      docs,
      doneBefore: new Map(),
    });

    expect(result.database.map((row) => row.doc.id).join(',')).toBe('a');
  });

  it('highlights the typed prefix in each row', () => {
    const result = partitionResults({
      query: 'ben',
      rankedIds: ['a'],
      docs,
      doneBefore: new Map(),
    });

    expect(JSON.stringify(result.database[0]?.highlight)).toBe('[[0,3]]');
  });

  it('offers Create when no result has the typed name, and not when one does', () => {
    const other = partitionResults({
      query: 'bench',
      rankedIds: ['a', 'b'],
      docs,
      doneBefore: new Map(),
    });
    const same = partitionResults({
      query: '  BENCH press ',
      rankedIds: ['a', 'b'],
      docs,
      doneBefore: new Map(),
    });
    const sameDoneBefore = partitionResults({
      query: 'bench press',
      rankedIds: ['a', 'b'],
      docs,
      doneBefore: new Map([['a', done(1)]]),
    });

    expect(other.showCreate).toBe(true);
    expect(same.showCreate).toBe(false);
    expect(sameDoneBefore.showCreate).toBe(false);
  });
});

describe('shouldOfferCreate', () => {
  const rows = [{ doc: doc('a', 'Bench Press') }, { doc: doc('b', 'Squat') }];

  it('is false for an empty or blank query', () => {
    expect(shouldOfferCreate('', rows)).toBe(false);
    expect(shouldOfferCreate('   ', rows)).toBe(false);
  });

  it("is false when a result's nameKey equals the normalized query", () => {
    expect(shouldOfferCreate(' SQUAT ', rows)).toBe(false);
  });

  it('is true for a non-empty query with no same-named result, even with fuzzy hits', () => {
    expect(shouldOfferCreate('bench', rows)).toBe(true);
    expect(shouldOfferCreate('anything', [])).toBe(true);
  });
});

describe('highlightRanges', () => {
  it("marks the 'Ben' of Bench", () => {
    expect(JSON.stringify(highlightRanges('Barbell Bench Press', 'ben'))).toBe('[[8,11]]');
  });

  it('marks one range per typed word, in order, ignoring case and extra spaces', () => {
    expect(JSON.stringify(highlightRanges('Barbell Bench Press', '  PRE   bar '))).toBe(
      '[[0,3],[14,17]]',
    );
  });

  it('marks nothing for an empty query or a word that is not a prefix', () => {
    expect(highlightRanges('Barbell Bench Press', '')).toHaveLength(0);
    expect(highlightRanges('Barbell Bench Press', 'ench')).toHaveLength(0);
  });

  it('does not mark one word twice for two terms', () => {
    expect(JSON.stringify(highlightRanges('Bench Press', 'b b'))).toBe('[[0,1]]');
  });
});

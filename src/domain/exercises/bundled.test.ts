import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BUNDLED_DATASET_VERSION, BUNDLED_EXERCISES, BUNDLED_SOURCE } from './bundled.generated';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from './types';

const SHAPE_KEYS = ['aliases', 'boost', 'category', 'equipment', 'id', 'name', 'primaryMuscle'];

describe('bundled exercise catalogue', () => {
  it('holds exactly 739 rows', () => {
    expect(BUNDLED_EXERCISES).toHaveLength(739);
  });

  it('has unique ids, sorted ascending', () => {
    const ids = BUNDLED_EXERCISES.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...ids].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('uses only known equipment values, or null', () => {
    const allowed: readonly (string | null)[] = [...EQUIPMENT_VALUES, null];
    const unknown = BUNDLED_EXERCISES.filter((row) => !allowed.includes(row.equipment));
    expect(unknown.map((row) => row.id)).toEqual([]);
  });

  it('gives every row a known primary muscle', () => {
    const allowed: readonly string[] = MUSCLE_VALUES;
    const unknown = BUNDLED_EXERCISES.filter((row) => !allowed.includes(row.primaryMuscle));
    expect(unknown.map((row) => row.id)).toEqual([]);
  });

  it('records the pinned upstream commit, checksum and dataset version', () => {
    expect(BUNDLED_SOURCE.commit).toBe('f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5');
    expect(BUNDLED_SOURCE.sha256).toBe(
      '5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf',
    );
  });

  it('derives the dataset version from the rows, so a content change changes the version', () => {
    const body = BUNDLED_EXERCISES.map((row) => `  ${JSON.stringify(row)},`).join('\n');
    const expected =
      2 + Number.parseInt(createHash('sha256').update(body).digest('hex').slice(0, 7), 16);
    expect(BUNDLED_DATASET_VERSION).toBe(expected);
    expect(Number.isInteger(BUNDLED_DATASET_VERSION)).toBe(true);
    expect(BUNDLED_DATASET_VERSION).toBeGreaterThan(1);
  });

  it('carries no key outside the BundledExercise shape', () => {
    const offenders = BUNDLED_EXERCISES.filter(
      (row) => Object.keys(row).sort().join(',') !== SHAPE_KEYS.join(','),
    );
    expect(offenders.map((row) => row.id)).toEqual([]);
  });
});

// Local copy of the normalizeKey rule (NFKC, trim, collapse whitespace, lowercase); the shared
// helper arrives in a later plan.
function nameKey(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

const byId = new Map(BUNDLED_EXERCISES.map((entry) => [entry.id, entry]));

function row(id: string) {
  const found = byId.get(id);
  if (!found) {
    throw new Error(`missing bundled row ${id}`);
  }
  return found;
}

describe('curated names and aliases', () => {
  it('names the medium-grip bench press "Barbell Bench Press" with bench aliases', () => {
    const bench = row('Barbell_Bench_Press_-_Medium_Grip');
    expect(bench.name).toBe('Barbell Bench Press');
    expect(bench.aliases).toContain('bench press');
    expect(bench.aliases).toContain('bench');
  });

  it.each([
    'Barbell_Deadlift',
    'Romanian_Deadlift',
    'Standing_Military_Press',
    'Barbell_Shoulder_Press',
    'Bent_Over_Barbell_Row',
    'Wide-Grip_Lat_Pulldown',
    'Pullups',
    'Chin-Up',
    'Dips_-_Triceps_Version',
    'Triceps_Pushdown',
    'Leg_Press',
    'Barbell_Squat',
    'Seated_Cable_Rows',
  ])('gives %s at least one alias and a raised boost', (id) => {
    const found = row(id);
    expect(found.aliases.length).toBeGreaterThan(0);
    expect(found.boost).toBeGreaterThan(1);
  });

  it.each([
    ['Standing_Military_Press', 'ohp'],
    ['Romanian_Deadlift', 'rdl'],
    ['Pullups', 'pullup'],
    ['Pullups', 'pull up'],
    ['Chin-Up', 'chin up'],
    ['Barbell_Squat', 'squat'],
    ['Seated_Cable_Rows', 'cable row'],
  ])('%s carries the alias %j', (id, alias) => {
    expect(row(id).aliases).toContain(alias);
  });

  it('gives Chin-Up the joined alias "chinup"', () => {
    expect(row('Chin-Up').aliases).toContain('chinup');
  });

  it('adds bb, db and kb short forms for Barbell, Dumbbell and Kettlebell names', () => {
    expect(row('Barbell_Curl').aliases).toContain('bb curl');
    expect(row('Dumbbell_Bench_Press').aliases).toContain('db bench press');
    expect(row('Kettlebell_Pistol_Squat').aliases).toContain('kb pistol squat');
  });

  it('adds the ez short form for EZ-bar names', () => {
    expect(row('EZ-Bar_Curl').aliases).toContain('ez bar curl');
  });

  it('stores aliases lowercase, de-duplicated and never equal to the row name', () => {
    const offenders = BUNDLED_EXERCISES.filter(
      (entry) =>
        entry.aliases.some((alias) => alias !== alias.toLowerCase()) ||
        new Set(entry.aliases).size !== entry.aliases.length ||
        entry.aliases.includes(nameKey(entry.name)),
    );
    expect(offenders.map((entry) => entry.id)).toEqual([]);
  });

  it('never repeats a normalized display name', () => {
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    for (const entry of BUNDLED_EXERCISES) {
      const key = nameKey(entry.name);
      const earlier = seen.get(key);
      if (earlier !== undefined) {
        collisions.push(`${earlier} / ${entry.id}`);
      }
      seen.set(key, entry.id);
    }
    expect(collisions).toEqual([]);
  });

  it('leaves no " - Medium Grip" suffix in any name', () => {
    const offenders = BUNDLED_EXERCISES.filter((entry) => entry.name.includes(' - Medium Grip'));
    expect(offenders.map((entry) => entry.id)).toEqual([]);
  });

  it('keeps boost within 1 to 2', () => {
    const offenders = BUNDLED_EXERCISES.filter((entry) => entry.boost < 1 || entry.boost > 2);
    expect(offenders.map((entry) => entry.id)).toEqual([]);
  });
});

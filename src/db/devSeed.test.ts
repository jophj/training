import { beforeEach, describe, expect, it } from 'vitest';
import { seedBundledExercises } from '../app/commands/seedExercises';
import { seedDevData } from './devSeed';
import { createDb, type TrainingDb } from './schema';
import { BODYWEIGHT_SETTING_KEY } from './settingsRepo';

let db: TrainingDb;

beforeEach(async () => {
  db = createDb(`devseed-${Math.random()}`);
  await seedBundledExercises(db);
});

describe('seedDevData', () => {
  it('seeds an empty database with templates, finished sessions, sets and a bodyweight setting', async () => {
    const outcome = await seedDevData(db, () => Date.UTC(2026, 11, 5, 12));
    expect(outcome.kind).toBe('seeded');
    expect(await db.templates.count()).toBe(3);
    expect(await db.sessions.where('status').equals('finished').count()).toBeGreaterThan(15);
    expect(await db.sets.count()).toBeGreaterThan(200);
    expect(await db.settings.get(BODYWEIGHT_SETTING_KEY)).toEqual({
      key: BODYWEIGHT_SETTING_KEY,
      // 83.4 kg rounded to the 0.25 kg step.
      value: 8350,
    });
  });

  it('is deterministic and never seeds over existing data', async () => {
    await seedDevData(db, () => Date.UTC(2026, 11, 5, 12));
    const sets = await db.sets.count();
    expect((await seedDevData(db)).kind).toBe('skipped');
    expect(await db.sets.count()).toBe(sets);
  });

  it('seeds only once when two tabs open an empty release database together', async () => {
    const otherTab = createDb(db.name);
    try {
      const outcomes = await Promise.all([seedDevData(db), seedDevData(otherTab)]);
      expect(outcomes.map(({ kind }) => kind).sort()).toEqual(['seeded', 'skipped']);
      expect(await db.templates.count()).toBe(3);
    } finally {
      otherTab.close();
    }
  });

  it('keeps every set inside its session and on the 0.25 kg step', async () => {
    await seedDevData(db, () => Date.UTC(2026, 11, 5, 12));
    for (const set of await db.sets.toArray()) {
      expect(set.weightCentikg % 25).toBe(0);
      expect(await db.sessions.get(set.sessionId)).toBeDefined();
    }
  });
});

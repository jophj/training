import { beforeEach, describe, expect, it } from 'vitest';
import { seedBundledExercises } from '../app/commands/seedExercises';
import { localDay } from '../domain/time';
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
    expect((await seedDevData(db, () => Date.UTC(2026, 11, 5, 12))).kind).toBe('skipped');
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

describe('sample dates on a later visit', () => {
  const FIRST_VISIT = new Date(2026, 11, 5, 12).getTime();
  const starts = async (database: TrainingDb) =>
    (await database.sessions.toArray()).map(({ startedAt }) => startedAt).sort((a, b) => a - b);

  it.each([1, 2, 3, 6, 7, 30, 113, 180, 400])(
    'after %i days the samples still cover the eight weeks up to now',
    async (days) => {
      const later = new Date(2026, 11, 5 + days, 12).getTime();
      await seedDevData(db, () => FIRST_VISIT);
      await seedDevData(db, () => later);

      const sessions = await db.sessions.toArray();
      const newest = Math.max(...sessions.map(({ startedAt }) => startedAt));
      expect(newest).toBeLessThanOrEqual(later);
      expect(later - newest).toBeLessThan(4 * 86_400_000);
      const oldest = Math.min(...sessions.map(({ startedAt }) => startedAt));
      expect(later - oldest).toBeLessThan(57 * 86_400_000);
      expect(new Set(sessions.map(({ localDate }) => localDate)).size).toBe(sessions.length);
      for (const session of sessions) {
        expect(session.localDate).toBe(localDay(new Date(session.startedAt)));
        for (const set of await db.sets.where('sessionId').equals(session.id).toArray()) {
          expect(set.loggedAt).toBeGreaterThan(session.startedAt);
          expect(set.loggedAt).toBeLessThanOrEqual(session.endedAt ?? 0);
        }
      }
    },
  );

  it('gives the same dates whether it is opened daily or once', async () => {
    await seedDevData(db, () => FIRST_VISIT);
    const once = createDb(`devseed-once-${Math.random()}`);
    await seedBundledExercises(once);
    await seedDevData(once, () => FIRST_VISIT);

    for (let day = 1; day <= 20; day++) {
      await seedDevData(db, () => new Date(2026, 11, 5 + day, 18).getTime());
    }
    await seedDevData(once, () => new Date(2026, 11, 25, 18).getTime());
    expect(await starts(db)).toEqual(await starts(once));
  });

  it('keeps the changes a tester made', async () => {
    await seedDevData(db, () => FIRST_VISIT);
    const [deleted, edited] = await db.sessions.orderBy('startedAt').toArray();
    if (!deleted || !edited) throw new Error('no sample sessions');
    await db.sessions.delete(deleted.id);
    await db.sessions.update(edited.id, { label: 'Renamed' });
    const own = { ...edited, id: 'own-session', label: 'Own' };
    await db.sessions.add(own);
    await db.templates.clear();

    const outcome = await seedDevData(db, () => new Date(2027, 5, 1, 12).getTime());
    expect(outcome.kind).toBe('refreshed');
    expect(await db.sessions.get(deleted.id)).toBeUndefined();
    expect((await db.sessions.get(edited.id))?.label).toBe('Renamed');
    expect(await db.sessions.get('own-session')).toEqual(own);
    expect(await db.templates.count()).toBe(0);
  });

  it('never moves data that the seed did not create', async () => {
    await seedDevData(db, () => FIRST_VISIT);
    await db.meta.delete('sampleData');
    const before = await starts(db);
    expect((await seedDevData(db, () => FIRST_VISIT + 1e10)).kind).toBe('skipped');
    expect(await starts(db)).toEqual(before);
  });
});

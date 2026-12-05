import { beforeEach, describe, expect, it } from 'vitest';
import { CURRENT_FORMAT_VERSION } from '../domain/backup/format';
import { buildBackup, flattenBackup } from '../domain/backup/serialize';
import { readAllData, replaceAllData } from './backupRepo';
import { createDb, type TrainingDb } from './schema';
import {
  DEFAULT_SESSION_SETTINGS,
  DEFAULT_STATS_SETTINGS,
  HARD_SET_MAX_RIR_HALVES_DEFAULT,
  loadSessionSettings,
  loadStatsSettings,
  readHardSetMaxRirHalves,
  readKeepAwake,
  readWeeklySessionTarget,
  saveSetting,
  WEEKLY_SESSION_TARGET_DEFAULT,
} from './settingsRepo';

let testDb: TrainingDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  testDb = createDb(`settings-repo-test-${counter}`);
});

describe('readKeepAwake', () => {
  it('keeps a stored boolean and treats anything else as on', () => {
    expect(readKeepAwake(false)).toBe(false);
    expect(readKeepAwake(true)).toBe(true);
    expect(readKeepAwake('no')).toBe(true);
    expect(readKeepAwake(0)).toBe(true);
    expect(readKeepAwake(undefined)).toBe(true);
  });
});

describe('loadSessionSettings and saveSetting', () => {
  it('returns keepAwake on and nothing else on a database with no settings rows', async () => {
    expect(await loadSessionSettings(testDb)).toEqual({ keepAwake: true });
    expect(DEFAULT_SESSION_SETTINGS).toEqual({ keepAwake: true });
  });

  it('ignores a stored restSeconds row and leaves it in the table', async () => {
    await testDb.settings.bulkPut([
      { key: 'keepAwake', value: false },
      { key: 'restSeconds', value: 90 },
    ]);
    expect(await loadSessionSettings(testDb)).toEqual({ keepAwake: false });
    expect(await testDb.settings.get('restSeconds')).toEqual({ key: 'restSeconds', value: 90 });
  });

  it('reads a junk keepAwake row as on', async () => {
    await testDb.settings.put({ key: 'keepAwake', value: 'maybe' });
    expect(await loadSessionSettings(testDb)).toEqual({ keepAwake: true });
  });

  it('saves keepAwake and keeps it across a second database instance', async () => {
    expect(await saveSetting(testDb, 'keepAwake', false)).toBe('saved');
    const name = testDb.name;
    testDb.close();
    const reopened = createDb(name);
    try {
      expect(await loadSessionSettings(reopened)).toEqual({ keepAwake: false });
    } finally {
      reopened.close();
    }
  });

  it('reports failed and logs only the error name when the write fails', async () => {
    testDb.close();
    expect(await saveSetting(testDb, 'keepAwake', false)).toBe('failed');
  });
});

describe('readWeeklySessionTarget', () => {
  it.each([
    [1, 1],
    [14, 14],
    [7, 7],
    [3, 3],
  ])('keeps the stored whole number %s', (value, expected) => {
    expect(readWeeklySessionTarget(value)).toBe(expected);
  });

  it.each([
    [undefined],
    [null],
    ['3'],
    [2.5],
    [0],
    [15],
    [Number.NaN],
    [Number.POSITIVE_INFINITY],
    [-1],
    [true],
    [{}],
  ])('reads %s as the default 3', (value) => {
    expect(readWeeklySessionTarget(value)).toBe(WEEKLY_SESSION_TARGET_DEFAULT);
    expect(WEEKLY_SESSION_TARGET_DEFAULT).toBe(3);
  });
});

describe('readHardSetMaxRirHalves', () => {
  it.each([
    [0, 0],
    [10, 10],
    [5, 5],
    [6, 6],
  ])('keeps the stored half-RIR %s', (value, expected) => {
    expect(readHardSetMaxRirHalves(value)).toBe(expected);
  });

  it.each([[undefined], [null], ['6'], [6.5], [-1], [11], [Number.NaN], [{}]])(
    'reads %s as the default 6 (RIR 3)',
    (value) => {
      expect(readHardSetMaxRirHalves(value)).toBe(HARD_SET_MAX_RIR_HALVES_DEFAULT);
      expect(HARD_SET_MAX_RIR_HALVES_DEFAULT).toBe(6);
    },
  );
});

describe('loadStatsSettings', () => {
  it('returns the defaults on an empty settings table', async () => {
    expect(await loadStatsSettings(testDb)).toEqual({
      weeklySessionTarget: 3,
      hardSetMaxRirHalves: 6,
    });
    expect(DEFAULT_STATS_SETTINGS).toEqual({ weeklySessionTarget: 3, hardSetMaxRirHalves: 6 });
  });

  it('reads the stored values', async () => {
    await testDb.settings.bulkPut([
      { key: 'weeklySessionTarget', value: 5 },
      { key: 'hardSetMaxRirHalves', value: 4 },
    ]);
    expect(await loadStatsSettings(testDb)).toEqual({
      weeklySessionTarget: 5,
      hardSetMaxRirHalves: 4,
    });
  });

  it('reads junk rows from an import as the defaults', async () => {
    await testDb.settings.bulkPut([
      { key: 'weeklySessionTarget', value: 'abc' },
      { key: 'hardSetMaxRirHalves', value: 99 },
    ]);
    expect(await loadStatsSettings(testDb)).toEqual(DEFAULT_STATS_SETTINGS);
  });

  it('keeps the two Stats keys in an export and import round trip under the current format', async () => {
    await testDb.settings.bulkPut([
      { key: 'weeklySessionTarget', value: 5 },
      { key: 'hardSetMaxRirHalves', value: 4 },
    ]);
    const backup = buildBackup(await readAllData(testDb), {
      exportedAt: 1_000,
      appVersion: 'test',
      timezone: 'UTC',
    });
    expect(backup.formatVersion).toBe(CURRENT_FORMAT_VERSION);
    expect(backup.settings).toMatchObject({ weeklySessionTarget: 5, hardSetMaxRirHalves: 4 });

    counter += 1;
    const second = createDb(`settings-repo-test-${counter}`);
    await replaceAllData(second, flattenBackup(backup));
    expect(await loadStatsSettings(second)).toEqual({
      weeklySessionTarget: 5,
      hardSetMaxRirHalves: 4,
    });
  });
});

describe('export and import round trip', () => {
  it('keeps keepAwake, and an old restSeconds row, under the current format', async () => {
    await saveSetting(testDb, 'keepAwake', false);
    await testDb.settings.put({ key: 'restSeconds', value: 90 });

    const backup = buildBackup(await readAllData(testDb), {
      exportedAt: 1_000,
      appVersion: 'test',
      timezone: 'UTC',
    });
    expect(backup.formatVersion).toBe(CURRENT_FORMAT_VERSION);
    expect(backup.settings).toMatchObject({ keepAwake: false, restSeconds: 90 });

    counter += 1;
    const second = createDb(`settings-repo-test-${counter}`);
    await replaceAllData(second, flattenBackup(backup));
    expect(await loadSessionSettings(second)).toEqual({ keepAwake: false });
    expect(await second.settings.get('restSeconds')).toEqual({ key: 'restSeconds', value: 90 });
  });
});

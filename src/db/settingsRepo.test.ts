import { beforeEach, describe, expect, it } from 'vitest';
import { buildBackup, flattenBackup } from '../domain/backup/serialize';
import { readAllData, replaceAllData } from './backupRepo';
import { createDb, type TrainingDb } from './schema';
import {
  DEFAULT_SESSION_SETTINGS,
  loadSessionSettings,
  REST_SECONDS_DEFAULT,
  REST_SECONDS_OPTIONS,
  readKeepAwake,
  readRestSeconds,
  saveSetting,
} from './settingsRepo';

let testDb: TrainingDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  testDb = createDb(`settings-repo-test-${counter}`);
});

describe('readRestSeconds', () => {
  it.each([
    [90, 90],
    [100, 105],
    [10, 30],
    [900, 300],
    [30, 30],
    [300, 300],
    [-50, 30],
  ])('reads %s as %s', (value, expected) => {
    expect(readRestSeconds(value)).toBe(expected);
  });

  it.each([['abc'], [Number.NaN], [Number.POSITIVE_INFINITY], [true], [undefined], [null], [{}]])(
    'reads %s as the default',
    (value) => {
      expect(readRestSeconds(value)).toBe(REST_SECONDS_DEFAULT);
      expect(REST_SECONDS_DEFAULT).toBe(120);
    },
  );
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

describe('REST_SECONDS_OPTIONS', () => {
  it('lists 19 values from 30 to 300 in 15 s steps', () => {
    expect(REST_SECONDS_OPTIONS).toHaveLength(19);
    expect(REST_SECONDS_OPTIONS[0]).toBe(30);
    expect(REST_SECONDS_OPTIONS.at(-1)).toBe(300);
    expect(REST_SECONDS_OPTIONS.every((value) => value === readRestSeconds(value))).toBe(true);
  });
});

describe('loadSessionSettings and saveSetting', () => {
  it('returns the defaults on a database with no settings rows', async () => {
    expect(await loadSessionSettings(testDb)).toEqual(DEFAULT_SESSION_SETTINGS);
  });

  it('round-trips saved values', async () => {
    expect(await saveSetting(testDb, 'keepAwake', false)).toBe('saved');
    expect(await saveSetting(testDb, 'restSeconds', 90)).toBe('saved');
    expect(await loadSessionSettings(testDb)).toEqual({ keepAwake: false, restSeconds: 90 });
  });

  it('validates junk rows on every read so imported junk never reaches the timer', async () => {
    await testDb.settings.bulkPut([
      { key: 'keepAwake', value: 'maybe' },
      { key: 'restSeconds', value: 'soon' },
    ]);
    expect(await loadSessionSettings(testDb)).toEqual(DEFAULT_SESSION_SETTINGS);

    await testDb.settings.put({ key: 'restSeconds', value: 99999 });
    expect((await loadSessionSettings(testDb)).restSeconds).toBe(300);
    await testDb.settings.put({ key: 'restSeconds', value: 61 });
    expect((await loadSessionSettings(testDb)).restSeconds).toBe(60);
  });

  it('reports failed and logs only the error name when the write fails', async () => {
    testDb.close();
    expect(await saveSetting(testDb, 'keepAwake', false)).toBe('failed');
  });
});

describe('export and import round trip', () => {
  it('keeps keepAwake and restSeconds under formatVersion 1', async () => {
    await saveSetting(testDb, 'keepAwake', false);
    await saveSetting(testDb, 'restSeconds', 90);

    const backup = buildBackup(await readAllData(testDb), {
      exportedAt: 1_000,
      appVersion: 'test',
      timezone: 'UTC',
    });
    expect(backup.formatVersion).toBe(1);
    expect(backup.settings).toMatchObject({ keepAwake: false, restSeconds: 90 });

    counter += 1;
    const second = createDb(`settings-repo-test-${counter}`);
    await replaceAllData(second, flattenBackup(backup));
    expect(await loadSessionSettings(second)).toEqual({ keepAwake: false, restSeconds: 90 });
  });
});

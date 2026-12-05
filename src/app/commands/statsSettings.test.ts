import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../../db/schema';
import { setHardSetThreshold, setWeeklySessionTarget } from './statsSettings';

const opened: TrainingDb[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`t-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

async function stored(database: TrainingDb, key: string): Promise<unknown> {
  return (await database.settings.get(key))?.value;
}

describe('NaN requests', () => {
  it('refuses NaN for the weekly target without writing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const database = await freshDb();
    const put = vi.spyOn(database.settings, 'put');

    expect(await setWeeklySessionTarget(database, Number.NaN)).toBe('failed');
    expect(put).not.toHaveBeenCalled();
    expect(await stored(database, 'weeklySessionTarget')).toBeUndefined();
  });

  it('refuses NaN for the hard-set threshold without writing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const database = await freshDb();
    const put = vi.spyOn(database.settings, 'put');

    expect(await setHardSetThreshold(database, Number.NaN)).toBe('failed');
    expect(put).not.toHaveBeenCalled();
    expect(await stored(database, 'hardSetMaxRirHalves')).toBeUndefined();
  });
});

describe('setWeeklySessionTarget', () => {
  it('stores a value inside the range', async () => {
    const database = await freshDb();
    expect(await setWeeklySessionTarget(database, 4)).toBe('saved');
    expect(await stored(database, 'weeklySessionTarget')).toBe(4);
  });

  it('clamps 0 to 1 and 20 to 14', async () => {
    const database = await freshDb();
    expect(await setWeeklySessionTarget(database, 0)).toBe('saved');
    expect(await stored(database, 'weeklySessionTarget')).toBe(1);
    expect(await setWeeklySessionTarget(database, 20)).toBe('saved');
    expect(await stored(database, 'weeklySessionTarget')).toBe(14);
  });

  it('rounds 4.6 to 5', async () => {
    const database = await freshDb();
    expect(await setWeeklySessionTarget(database, 4.6)).toBe('saved');
    expect(await stored(database, 'weeklySessionTarget')).toBe(5);
  });

  it('returns unchanged and does not put when the stored value is requested again', async () => {
    const database = await freshDb();
    await database.settings.put({ key: 'weeklySessionTarget', value: 5 });
    const put = vi.spyOn(database.settings, 'put');

    expect(await setWeeklySessionTarget(database, 5)).toBe('unchanged');
    expect(put).not.toHaveBeenCalled();
    expect(await stored(database, 'weeklySessionTarget')).toBe(5);
  });

  it('treats a missing row as the default 3 and skips the write for 3', async () => {
    const database = await freshDb();
    const put = vi.spyOn(database.settings, 'put');

    expect(await setWeeklySessionTarget(database, 3)).toBe('unchanged');
    expect(put).not.toHaveBeenCalled();
    expect(await database.settings.get('weeklySessionTarget')).toBeUndefined();
  });

  it('keeps the last of two writes (4 then 5)', async () => {
    const database = await freshDb();
    expect(await setWeeklySessionTarget(database, 4)).toBe('saved');
    expect(await setWeeklySessionTarget(database, 5)).toBe('saved');
    expect(await stored(database, 'weeklySessionTarget')).toBe(5);
  });

  it('returns failed and logs only the error name when the write is rejected', async () => {
    const database = await freshDb();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(database.settings, 'put').mockRejectedValueOnce(
      new DOMException('x', 'QuotaExceededError'),
    );

    expect(await setWeeklySessionTarget(database, 9)).toBe('failed');
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('QuotaExceededError');
    expect(logged).not.toContain('9');
    expect(await database.settings.get('weeklySessionTarget')).toBeUndefined();
  });
});

describe('setHardSetThreshold', () => {
  it('stores half-RIR 5', async () => {
    const database = await freshDb();
    expect(await setHardSetThreshold(database, 5)).toBe('saved');
    expect(await stored(database, 'hardSetMaxRirHalves')).toBe(5);
  });

  it('clamps -3 to 0 and 12 to 10', async () => {
    const database = await freshDb();
    expect(await setHardSetThreshold(database, -3)).toBe('saved');
    expect(await stored(database, 'hardSetMaxRirHalves')).toBe(0);
    expect(await setHardSetThreshold(database, 12)).toBe('saved');
    expect(await stored(database, 'hardSetMaxRirHalves')).toBe(10);
  });

  it('returns unchanged for the stored value and for the default on a missing row', async () => {
    const database = await freshDb();
    expect(await setHardSetThreshold(database, 6)).toBe('unchanged');
    await database.settings.put({ key: 'hardSetMaxRirHalves', value: 7 });
    expect(await setHardSetThreshold(database, 7)).toBe('unchanged');
  });

  it('keeps the last of two writes', async () => {
    const database = await freshDb();
    await setHardSetThreshold(database, 4);
    await setHardSetThreshold(database, 5);
    expect(await stored(database, 'hardSetMaxRirHalves')).toBe(5);
  });

  it('returns failed when the write is rejected', async () => {
    const database = await freshDb();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(database.settings, 'put').mockRejectedValueOnce(
      new DOMException('x', 'QuotaExceededError'),
    );

    expect(await setHardSetThreshold(database, 2)).toBe('failed');
    expect(await database.settings.get('hardSetMaxRirHalves')).toBeUndefined();
  });
});

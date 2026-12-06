import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../../db/schema';
import { BODYWEIGHT_SETTING_KEY } from '../../db/settingsRepo';
import {
  BODYWEIGHT_MAX_CENTIKG,
  BODYWEIGHT_MIN_CENTIKG,
  parseBodyweightInput,
  saveBodyweight,
} from './bodyweight';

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

describe('parseBodyweightInput (T-03-09)', () => {
  it('reads a dot decimal', () => {
    expect(parseBodyweightInput('82.4')).toBe(8240);
  });

  it('reads a comma decimal and rounds down to 0.1 kg', () => {
    expect(parseBodyweightInput('82,44')).toBe(8240);
  });

  it('rounds up from the half step', () => {
    expect(parseBodyweightInput('82,46')).toBe(8250);
  });

  it('ignores surrounding spaces and accepts the upper bound', () => {
    expect(parseBodyweightInput(' 300 ')).toBe(30000);
  });

  it('accepts the lower bound', () => {
    expect(parseBodyweightInput('30')).toBe(3000);
  });

  it.each(['29.9', '300.1', '0', '1e3'])('rejects %j as out of range or not digits', (text) => {
    expect(parseBodyweightInput(text)).toBeNull();
  });

  it.each(['', '   ', 'abc', '8.2.4', '-80', '82,4,1', '8 2', '+80'])('rejects %j', (text) => {
    expect(parseBodyweightInput(text)).toBeNull();
  });
});

describe('saveBodyweight (EXER-04)', () => {
  it('exposes the 30 to 300 kg range in centikg', () => {
    expect(BODYWEIGHT_MIN_CENTIKG).toBe(3000);
    expect(BODYWEIGHT_MAX_CENTIKG).toBe(30000);
  });

  it('writes one settings row', async () => {
    const database = await freshDb();

    const outcome = await saveBodyweight(database, 8240);

    expect(outcome).toEqual({ kind: 'saved' });
    expect(await database.settings.toArray()).toEqual([
      { key: BODYWEIGHT_SETTING_KEY, value: 8240 },
    ]);
  });

  it('a second save overwrites the value', async () => {
    const database = await freshDb();

    await saveBodyweight(database, 8240);
    await saveBodyweight(database, 8300);

    expect(await database.settings.toArray()).toEqual([
      { key: BODYWEIGHT_SETTING_KEY, value: 8300 },
    ]);
  });

  it.each([2999, 30001, 8240.5, Number.NaN])(
    'returns invalid and writes nothing for %j',
    async (value) => {
      const database = await freshDb();

      const outcome = await saveBodyweight(database, value);

      expect(outcome.kind).toBe('invalid');
      expect(await database.settings.count()).toBe(0);
    },
  );

  it('returns failed when the write rejects, logging only the error name', async () => {
    const database = await freshDb();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(database.settings, 'put').mockRejectedValue(new Error('disk full 82.4'));

    const outcome = await saveBodyweight(database, 8240);

    expect(outcome.kind).toBe('failed');
    expect(await database.settings.count()).toBe(0);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('82.4');
  });
});

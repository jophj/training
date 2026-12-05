import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../../db/schema';
import {
  BODYWEIGHT_MAX_CENTIKG,
  BODYWEIGHT_MIN_CENTIKG,
  deleteBodyweight,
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

const NOON = new Date(2026, 11, 4, 12, 0).getTime();
const TEN_MINUTES = 10 * 60_000;
const TWENTY_SIX_HOURS = 26 * 60 * 60_000;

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

  it('adds one entry dated now', async () => {
    const database = await freshDb();

    const outcome = await saveBodyweight(database, 8240, () => NOON);

    expect(outcome.kind).toBe('saved');
    const rows = await database.bodyweights.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ measuredAt: NOON, weightCentikg: 8240 });
    expect(outcome.kind === 'saved' && outcome.id).toBe(rows[0]?.id);
  });

  it('a second save on the same local day leaves one row with the second value', async () => {
    const database = await freshDb();

    await saveBodyweight(database, 8240, () => NOON);
    await saveBodyweight(database, 8300, () => NOON + TEN_MINUTES);

    const rows = await database.bodyweights.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ measuredAt: NOON + TEN_MINUTES, weightCentikg: 8300 });
  });

  it('a save on another day keeps the earlier entry', async () => {
    const database = await freshDb();

    await saveBodyweight(database, 8240, () => NOON);
    await saveBodyweight(database, 8300, () => NOON + TWENTY_SIX_HOURS);

    const rows = await database.bodyweights.orderBy('measuredAt').toArray();
    expect(rows.map((row) => row.weightCentikg)).toEqual([8240, 8300]);
  });

  it.each([2990, 30010, 8240.5, Number.NaN])(
    'returns invalid and writes nothing for %j',
    async (value) => {
      const database = await freshDb();

      const outcome = await saveBodyweight(database, value, () => NOON);

      expect(outcome.kind).toBe('invalid');
      expect(await database.bodyweights.count()).toBe(0);
    },
  );

  it('returns failed when the transaction rejects, logging only the error name', async () => {
    const database = await freshDb();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(database.bodyweights, 'add').mockRejectedValue(new Error('disk full 82.4'));

    const outcome = await saveBodyweight(database, 8240, () => NOON);

    expect(outcome.kind).toBe('failed');
    expect(await database.bodyweights.count()).toBe(0);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('82.4');
  });
});

describe('deleteBodyweight (EXER-04)', () => {
  it('removes the row', async () => {
    const database = await freshDb();
    const saved = await saveBodyweight(database, 8240, () => NOON);
    const id = saved.kind === 'saved' ? saved.id : '';

    expect(await deleteBodyweight(database, id)).toBe('deleted');
    expect(await database.bodyweights.count()).toBe(0);
  });

  it('still resolves for an unknown id', async () => {
    const database = await freshDb();

    expect(await deleteBodyweight(database, 'nope')).toBe('deleted');
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Migration, migrateToCurrent } from './migrations';
import { checkImportSize, MAX_IMPORT_BYTES, parseBackup } from './parse';
import { summarizeBackup } from './summary';

const sampleText = readFileSync('fixtures/export-v1-sample.json', 'utf8');
const emptyText = readFileSync('fixtures/export-v1-empty.json', 'utf8');
const tooNewText = readFileSync('fixtures/export-v99-too-new.json', 'utf8');

function parsedOk(text: string) {
  const result = parseBackup(text);
  if (!result.ok) throw new Error(`expected ok, got ${result.reason}`);
  return result.backup;
}

describe('parseBackup, valid files', () => {
  it('turns the v1 sample into a validated backup with 2 sessions and 6 sets', () => {
    const backup = parsedOk(sampleText);
    expect(backup.sessions).toHaveLength(2);
    expect(backup.sessions.reduce((n, s) => n + s.sets.length, 0)).toBe(6);
    expect(backup.sessions.reduce((n, s) => n + s.sessionExercises.length, 0)).toBe(3);
  });

  it('summarizes the sample as 2 sessions and the later session start', () => {
    expect(summarizeBackup(parsedOk(sampleText))).toEqual({
      sessions: 2,
      lastStartedAt: 1796236200000,
    });
  });

  it('parses the empty fixture with no sessions and no last start', () => {
    const backup = parsedOk(emptyText);
    expect(backup.sessions).toHaveLength(0);
    expect(summarizeBackup(backup)).toEqual({ sessions: 0, lastStartedAt: null });
  });

  it('keeps the frozen timezone and localDate exactly as written', () => {
    const backup = parsedOk(sampleText);
    expect(backup.sessions.map((s) => s.timezone)).toEqual([
      'Europe/Amsterdam',
      'Europe/Amsterdam',
    ]);
    expect(backup.sessions.map((s) => s.localDate)).toEqual(['2026-11-30', '2026-12-02']);
  });
});

function reasonOf(text: string): string {
  const result = parseBackup(text);
  if (result.ok) throw new Error('expected a rejection');
  return result.reason;
}

function withChange(change: (raw: Record<string, unknown>) => void): string {
  const raw = JSON.parse(sampleText) as Record<string, unknown>;
  change(raw);
  return JSON.stringify(raw);
}

describe('parseBackup, rejections', () => {
  it('rejects a formatVersion newer than the app as too_new', () => {
    expect(reasonOf(tooNewText)).toBe('too_new');
  });

  it('rejects text cut in the middle as not_json', () => {
    expect(reasonOf(sampleText.slice(0, Math.floor(sampleText.length / 2)))).toBe('not_json');
  });

  it('rejects another app name as wrong_app', () => {
    const text = withChange((raw) => {
      raw.app = 'other-app';
    });
    expect(reasonOf(text)).toBe('wrong_app');
  });

  it('rejects JSON that is not an object as wrong_app', () => {
    expect(reasonOf('[1, 2, 3]')).toBe('wrong_app');
    expect(reasonOf('"training"')).toBe('wrong_app');
    expect(reasonOf('null')).toBe('wrong_app');
  });

  it('rejects a set without weightCentikg as invalid', () => {
    const text = withChange((raw) => {
      const sessions = raw.sessions as { sets: Record<string, unknown>[] }[];
      delete sessions[0]?.sets[0]?.weightCentikg;
    });
    expect(reasonOf(text)).toBe('invalid');
  });

  it('rejects formatVersion 0 and 1.5 as invalid', () => {
    for (const version of [0, 1.5]) {
      const text = withChange((raw) => {
        raw.formatVersion = version;
      });
      expect(reasonOf(text)).toBe('invalid');
    }
  });

  it('rejects a missing formatVersion as invalid', () => {
    const text = withChange((raw) => {
      delete raw.formatVersion;
    });
    expect(reasonOf(text)).toBe('invalid');
  });
});

describe('checkImportSize', () => {
  it('rejects one byte above 50 MiB as too_large and accepts a small file', () => {
    expect(checkImportSize(50 * 1024 * 1024 + 1)).toBe('too_large');
    expect(checkImportSize(MAX_IMPORT_BYTES)).toBeNull();
    expect(checkImportSize(1000)).toBeNull();
  });
});

describe('migrateToCurrent', () => {
  const calls: string[] = [];
  const stepA: Migration = (raw) => {
    calls.push('a');
    return { ...raw, fromA: true };
  };
  const stepB: Migration = (raw) => {
    calls.push('b');
    return { ...raw, fromB: true };
  };

  it('applies each step once, in order, and sets formatVersion to the target', () => {
    calls.length = 0;
    const result = migrateToCurrent({ formatVersion: 1 }, 3, { 1: stepA, 2: stepB });
    expect(calls).toEqual(['a', 'b']);
    expect(result).toEqual({ formatVersion: 3, fromA: true, fromB: true });
  });

  it('leaves a file already at the target unchanged', () => {
    calls.length = 0;
    const raw = { formatVersion: 3, keep: 'me' };
    expect(migrateToCurrent(raw, 3, { 1: stepA, 2: stepB })).toEqual(raw);
    expect(calls).toEqual([]);
  });

  it('throws when a step is missing', () => {
    expect(() => migrateToCurrent({ formatVersion: 1 }, 3, { 1: stepA })).toThrow();
  });
});

describe('prototype pollution', () => {
  it('does not change Object.prototype when the root carries a __proto__ key', () => {
    const text = sampleText.replace('{', '{"__proto__": {"polluted": true},');
    parseBackup(text);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });
});

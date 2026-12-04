import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBackup } from './parse';
import { summarizeBackup } from './summary';

const sampleText = readFileSync('fixtures/export-v1-sample.json', 'utf8');
const emptyText = readFileSync('fixtures/export-v1-empty.json', 'utf8');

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

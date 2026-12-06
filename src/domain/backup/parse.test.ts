import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS, type Migration, migrateToCurrent } from './migrations';
import { checkImportSize, MAX_IMPORT_BYTES, parseBackup } from './parse';
import { toBackupJson } from './serialize';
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

describe('formatVersion 1 files (durationSeconds migration)', () => {
  type RawSession = Record<string, unknown>;

  function v1WithSessions(change: (sessions: RawSession[]) => void): string {
    return withChange((raw) => change(raw.sessions as RawSession[]));
  }

  it('parses the v1 sample as formatVersion 3 with durationSeconds 3600 on both sessions', () => {
    const backup = parsedOk(sampleText);
    expect(backup.formatVersion).toBe(3);
    expect(backup.sessions.map((s) => s.durationSeconds)).toEqual([3600, 3600]);
  });

  it('gives an active session null', () => {
    const text = v1WithSessions((sessions) => {
      const second = sessions[1] as RawSession;
      second.status = 'active';
      second.endedAt = null;
    });
    expect(parsedOk(text).sessions.map((s) => s.durationSeconds)).toEqual([3600, null]);
  });

  it('floors a finished v1 session of 1_999 ms to 1', () => {
    const text = v1WithSessions((sessions) => {
      const first = sessions[0] as RawSession;
      first.endedAt = (first.startedAt as number) + 1_999;
    });
    expect(parsedOk(text).sessions[0]?.durationSeconds).toBe(1);
  });

  it('MIGRATIONS[1] returns new objects and leaves its input unchanged', () => {
    const raw = JSON.parse(sampleText) as Record<string, unknown>;
    const before = JSON.stringify(raw);
    const out = (MIGRATIONS[1] as Migration)(raw);
    expect(JSON.stringify(raw)).toBe(before);
    expect(out).not.toBe(raw);
    expect(out.sessions).not.toBe(raw.sessions);
    expect((out.sessions as RawSession[])[0]).not.toBe((raw.sessions as RawSession[])[0]);
  });

  it('passes a non-array sessions value and non-object entries through for the schema to reject', () => {
    const migrate = MIGRATIONS[1] as Migration;
    expect(migrate({ sessions: 'nope' })).toEqual({ sessions: 'nope' });
    expect(migrate({ sessions: [5, null, 'x'] })).toEqual({ sessions: [5, null, 'x'] });
    expect(
      reasonOf(
        withChange((raw) => {
          raw.sessions = [5];
        }),
      ),
    ).toBe('invalid');
    expect(
      reasonOf(
        withChange((raw) => {
          raw.sessions = 'nope';
        }),
      ),
    ).toBe('invalid');
  });
});

describe('formatVersion 1 and 2 files (bodyweight migration)', () => {
  type Raw = Record<string, unknown>;

  it('moves the single bodyweight entry of the v1 sample into settings.bodyweightCentikg', () => {
    const backup = parsedOk(sampleText);
    expect(backup.formatVersion).toBe(3);
    expect(backup.settings).toEqual({ restSeconds: 120, bodyweightCentikg: 8250 });
    expect('bodyweights' in backup).toBe(false);
  });

  function v2With(bodyweights: unknown, settings: Raw = {}): Raw {
    return {
      ...(JSON.parse(emptyText) as Raw),
      formatVersion: 2,
      settings,
      bodyweights,
    };
  }

  it('takes the newest entry of a v2 file by measuredAt, the later one on a tie', () => {
    const migrate = MIGRATIONS[2] as Migration;
    const out = migrate(
      v2With([
        { id: 'a', measuredAt: 300, weightCentikg: 8300 },
        { id: 'b', measuredAt: 500, weightCentikg: 8100 },
        { id: 'c', measuredAt: 500, weightCentikg: 8200 },
        { id: 'd', measuredAt: 100, weightCentikg: 8000 },
      ]),
    );
    expect(out.settings).toEqual({ bodyweightCentikg: 8200 });
    expect('bodyweights' in out).toBe(false);
  });

  it('skips malformed entries and keeps an existing setting', () => {
    const migrate = MIGRATIONS[2] as Migration;
    expect(
      migrate(v2With([5, null, { measuredAt: 'x', weightCentikg: 8000 }, { measuredAt: 1 }]))
        .settings,
    ).toEqual({});
    expect(
      migrate(
        v2With([{ id: 'a', measuredAt: 1, weightCentikg: 8000 }], { bodyweightCentikg: 9000 }),
      ).settings,
    ).toEqual({ bodyweightCentikg: 9000 });
  });

  it('MIGRATIONS[2] leaves its input unchanged and passes a non-array through for the schema to reject', () => {
    const migrate = MIGRATIONS[2] as Migration;
    const raw = v2With([{ id: 'a', measuredAt: 1, weightCentikg: 8000 }]);
    const before = JSON.stringify(raw);
    migrate(raw);
    expect(JSON.stringify(raw)).toBe(before);
    expect(migrate({ bodyweights: 'nope' })).toEqual({ bodyweights: 'nope' });
    expect(reasonOf(JSON.stringify(v2With('nope')))).toBe('invalid');
  });

  it('imports a v2 file with entries as formatVersion 3 and rejects a leftover bodyweights key at v3', () => {
    const backup = parsedOk(
      JSON.stringify(v2With([{ id: 'a', measuredAt: 1, weightCentikg: 8123 }])),
    );
    expect(backup.formatVersion).toBe(3);
    expect(backup.settings).toEqual({ bodyweightCentikg: 8123 });
    expect(reasonOf(JSON.stringify({ ...v2With([]), formatVersion: 3 }))).toBe('invalid');
  });
});

describe('formatVersion 3 files', () => {
  function v2Text(change: (session: Record<string, unknown>) => void): string {
    const raw = JSON.parse(toBackupJson(parsedOk(sampleText))) as Record<string, unknown>;
    change((raw.sessions as Record<string, unknown>[])[0] as Record<string, unknown>);
    return JSON.stringify(raw);
  }

  it('round-trips through toBackupJson as formatVersion 3 with durationSeconds', () => {
    const raw = JSON.parse(toBackupJson(parsedOk(sampleText))) as Record<string, unknown>;
    expect(raw.formatVersion).toBe(3);
    expect('bodyweights' in raw).toBe(false);
    expect((raw.settings as Record<string, unknown>).bodyweightCentikg).toBe(8250);
    expect((raw.sessions as Record<string, unknown>[])[0]?.durationSeconds).toBe(3600);
  });

  it('rejects a session without durationSeconds as invalid', () => {
    expect(
      reasonOf(
        v2Text((session) => {
          delete session.durationSeconds;
        }),
      ),
    ).toBe('invalid');
  });

  it('rejects a negative and a fractional durationSeconds as invalid', () => {
    expect(
      reasonOf(
        v2Text((session) => {
          session.durationSeconds = -1;
        }),
      ),
    ).toBe('invalid');
    expect(
      reasonOf(
        v2Text((session) => {
          session.durationSeconds = 1.5;
        }),
      ),
    ).toBe('invalid');
  });

  it('accepts null on an active session', () => {
    const text = v2Text((session) => {
      session.status = 'active';
      session.endedAt = null;
      session.durationSeconds = null;
    });
    expect(parsedOk(text).sessions[0]?.durationSeconds).toBeNull();
  });
});

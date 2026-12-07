import { describe, expect, it } from 'vitest';
import {
  checkWorkoutFileSize,
  MAX_WORKOUT_FILE_BYTES,
  parseWorkoutFile,
  toWorkoutFileJson,
  workoutFileName,
} from './format';

const ENTRY = { name: 'Push', exercises: [{ name: 'Barbell Bench Press', muscle: 'chest' }] };

function file(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    format: 'training-workouts',
    version: 1,
    workouts: [ENTRY],
    ...overrides,
  });
}

function rejection(text: string) {
  const result = parseWorkoutFile(text);
  if (result.ok) throw new Error('expected a rejection');
  return result;
}

describe('parseWorkoutFile gates', () => {
  it('rejects text that is not JSON', () => {
    expect(rejection('nope').reason).toBe('not_json');
  });

  it('rejects a non-object and a foreign format', () => {
    expect(rejection('[]').reason).toBe('wrong_format');
    expect(rejection('"x"').reason).toBe('wrong_format');
    expect(rejection('{}').reason).toBe('wrong_format');
    expect(rejection(JSON.stringify({ format: 'x' })).reason).toBe('wrong_format');
  });

  it('recognises a data backup', () => {
    expect(rejection(JSON.stringify({ app: 'training', formatVersion: 3 })).reason).toBe('backup');
  });

  it('rejects a file from a newer version', () => {
    expect(rejection(file({ version: 2 })).reason).toBe('too_new');
  });

  it('rejects a version that is not a whole number of at least 1', () => {
    for (const version of ['1', 0, 1.5, null]) {
      const result = rejection(file({ version }));
      expect(result.reason).toBe('invalid');
      expect(result.at).toBe('version');
    }
  });

  it('names the JSON path of the first error', () => {
    const result = rejection(
      file({
        workouts: [
          ENTRY,
          {
            name: 'Pull',
            exercises: [
              { name: 'Row', muscle: 'lats' },
              { name: 'Curl', muscle: 'not a muscle' },
            ],
          },
        ],
      }),
    );
    expect(result.reason).toBe('invalid');
    expect(result.at).toBe('workouts[1].exercises[1].muscle');
  });

  it('rejects an unknown equipment value and a missing name', () => {
    expect(
      rejection(
        file({
          workouts: [{ name: 'A', exercises: [{ name: 'X', muscle: 'chest', equipment: 'rock' }] }],
        }),
      ).at,
    ).toBe('workouts[0].exercises[0].equipment');
    expect(rejection(file({ workouts: [{ exercises: ENTRY.exercises }] })).at).toBe(
      'workouts[0].name',
    );
  });

  it('rejects 0 workouts and 101 workouts', () => {
    expect(rejection(file({ workouts: [] })).reason).toBe('invalid');
    expect(rejection(file({ workouts: Array.from({ length: 101 }, () => ENTRY) })).reason).toBe(
      'invalid',
    );
    expect(parseWorkoutFile(file({ workouts: Array.from({ length: 100 }, () => ENTRY) })).ok).toBe(
      true,
    );
  });

  it('rejects a workout with no exercises or more than 50', () => {
    expect(rejection(file({ workouts: [{ name: 'A', exercises: [] }] })).reason).toBe('invalid');
    const many = Array.from({ length: 51 }, (_, index) => ({ name: `E${index}`, muscle: 'chest' }));
    expect(rejection(file({ workouts: [{ name: 'A', exercises: many }] })).reason).toBe('invalid');
  });

  it('strips unknown keys instead of failing', () => {
    const result = parseWorkoutFile(
      file({
        notes: 'x',
        workouts: [
          {
            name: 'Push',
            notes: 'x',
            exercises: [{ name: 'Bench', muscle: 'chest', sets: 3, reps: 8, notes: 'slow' }],
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.file.workouts[0]?.exercises[0]).toEqual({ name: 'Bench', muscle: 'chest' });
    expect(Object.keys(result.file)).toEqual(['format', 'version', 'workouts']);
  });

  it('allows label and equipment to be absent, and equipment to be null', () => {
    const result = parseWorkoutFile(
      file({
        workouts: [
          {
            name: 'A',
            exercises: [
              { name: 'X', muscle: 'chest' },
              { name: 'Y', muscle: 'chest', equipment: null },
              { name: 'Z', muscle: 'chest', equipment: 'barbell' },
            ],
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('leaves Object.prototype clean for a __proto__ key', () => {
    const text = `{"format":"training-workouts","version":1,"__proto__":{"polluted":true},"workouts":[{"name":"A","__proto__":{"polluted":true},"exercises":[{"name":"X","muscle":"chest","__proto__":{"polluted":true}}]}]}`;
    const result = parseWorkoutFile(text);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('trims names and rejects blank ones', () => {
    const ok = parseWorkoutFile(
      file({ workouts: [{ name: '  Push  ', exercises: ENTRY.exercises }] }),
    );
    expect(ok.ok && ok.file.workouts[0]?.name).toBe('Push');
    expect(rejection(file({ workouts: [{ name: '   ', exercises: ENTRY.exercises }] })).at).toBe(
      'workouts[0].name',
    );
  });
});

describe('workout file helpers', () => {
  it('checks the size at the cap', () => {
    expect(checkWorkoutFileSize(MAX_WORKOUT_FILE_BYTES)).toBeNull();
    expect(checkWorkoutFileSize(MAX_WORKOUT_FILE_BYTES + 1)).toBe('too_large');
  });

  it('names the file after the local time', () => {
    expect(workoutFileName(new Date(2026, 11, 4, 18, 42))).toBe(
      'training-workouts-2026-12-04-1842.json',
    );
  });

  it('writes indented JSON with a trailing newline that parses back', () => {
    const parsed = parseWorkoutFile(file());
    if (!parsed.ok) throw new Error('fixture must parse');
    const json = toWorkoutFileJson(parsed.file);
    expect(json.endsWith('}\n')).toBe(true);
    expect(json).toContain('\n  "format"');
    expect(parseWorkoutFile(json)).toEqual(parsed);
  });
});

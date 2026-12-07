// The workouts file is the shareable, AI-writable form of saved workouts (templates): a name, a
// session label and an ordered exercise list per workout, nothing else. It is separate from the
// data backup in src/domain/backup, which it never touches. Pure: no Dexie and no UI imports.
import { z } from 'zod';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../exercises/types';
import { localStamp } from '../time';

export const WORKOUT_FILE_FORMAT = 'training-workouts';
export const WORKOUT_FILE_VERSION = 1;
export const MAX_WORKOUT_FILE_BYTES = 1024 * 1024;
export const MAX_FILE_WORKOUTS = 100;
export const MAX_WORKOUT_EXERCISES = 50;
/** Cap on every text field of the file; the 40 and 60 code point cuts happen at write time. */
export const MAX_FILE_TEXT = 200;

const text = z.string().trim().min(1).max(MAX_FILE_TEXT);

// Plain z.object strips unknown keys on purpose: an AI that adds sets or reps does not break the import.
const WorkoutFileExerciseSchema = z.object({
  name: text,
  muscle: z.enum(MUSCLE_VALUES),
  equipment: z.enum(EQUIPMENT_VALUES).nullable().optional(),
});

const WorkoutFileWorkoutSchema = z.object({
  name: text,
  label: z.string().trim().max(MAX_FILE_TEXT).optional(),
  exercises: z.array(WorkoutFileExerciseSchema).min(1).max(MAX_WORKOUT_EXERCISES),
});

export const WorkoutFileSchema = z.object({
  format: z.literal(WORKOUT_FILE_FORMAT),
  version: z.literal(WORKOUT_FILE_VERSION),
  workouts: z.array(WorkoutFileWorkoutSchema).min(1).max(MAX_FILE_WORKOUTS),
});

export type WorkoutFile = z.infer<typeof WorkoutFileSchema>;
export type WorkoutFileWorkout = z.infer<typeof WorkoutFileWorkoutSchema>;
export type WorkoutFileExercise = z.infer<typeof WorkoutFileExerciseSchema>;

export type WorkoutFileRejection =
  | 'too_large'
  | 'not_json'
  | 'backup'
  | 'wrong_format'
  | 'too_new'
  | 'invalid';

export type ParseWorkoutFileResult =
  | { ok: true; file: WorkoutFile }
  | { ok: false; reason: WorkoutFileRejection; at: string };

/** Size gate, run on the file size before the file is read. */
export function checkWorkoutFileSize(bytes: number): WorkoutFileRejection | null {
  return bytes > MAX_WORKOUT_FILE_BYTES ? 'too_large' : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 'workouts[1].exercises[2].muscle': numbers as [n], keys joined with '.'. '' for an empty path. */
function jsonPath(path: readonly PropertyKey[]): string {
  let result = '';
  for (const part of path) {
    if (typeof part === 'number') {
      result += `[${part}]`;
    } else {
      result += result === '' ? String(part) : `.${String(part)}`;
    }
  }
  return result;
}

function reject(reason: WorkoutFileRejection, at = ''): ParseWorkoutFileResult {
  return { ok: false, reason, at };
}

/**
 * Turns the text of a workouts file into a validated WorkoutFile. Gates run in order (JSON, shape,
 * backup, format, version, schema). Plain JSON.parse only: no reviver, and the parsed value is never
 * merged into another object (a `__proto__` key stays an own property of the parsed object).
 */
export function parseWorkoutFile(input: string): ParseWorkoutFileResult {
  let raw: unknown;
  try {
    raw = JSON.parse(input);
  } catch {
    return reject('not_json');
  }

  if (!isPlainObject(raw)) return reject('wrong_format');
  if (raw.app === 'training' && !('format' in raw)) return reject('backup');
  if (raw.format !== WORKOUT_FILE_FORMAT) return reject('wrong_format');

  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return reject('invalid', 'version');
  }
  if (version > WORKOUT_FILE_VERSION) return reject('too_new');

  const result = WorkoutFileSchema.safeParse(raw);
  if (!result.success) {
    return reject('invalid', jsonPath(result.error.issues[0]?.path ?? []));
  }
  return { ok: true, file: result.data };
}

/** 'training-workouts-2026-12-04-1842.json' */
export function workoutFileName(d: Date): string {
  return `training-workouts-${localStamp(d)}.json`;
}

export function toWorkoutFileJson(file: WorkoutFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

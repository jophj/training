import { z } from 'zod';
import type {
  Bodyweight,
  Exercise,
  Session,
  SessionExercise,
  SetEntry,
  Template,
} from '../../db/schema';

// D-07: ONE versioned format for manual export, the rolling backup and the pre-import snapshot.
// formatVersion 2 added sessions[].durationSeconds, and MIGRATIONS[1] fills it for version 1 files.
// Any further field means the next version plus a migration step and a fixture test.
export const CURRENT_FORMAT_VERSION = 2;

const id = z.string().min(1);
const epochMs = z.number().int().nonnegative();
const centikg = z.number().int().nonnegative();
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const loadType = z.enum(['external', 'bodyweight', 'assisted']);
const setKind = z.enum(['normal', 'warmup', 'drop']);

const templateSlot = z.strictObject({
  slotId: id,
  exerciseId: id,
});

const ExerciseRow = z.strictObject({
  id,
  name: z.string(),
  nameKey: z.string(),
  equipment: z.string().nullable(),
  primaryMuscle: z.string(),
  loadType,
  source: z.enum(['bundled', 'custom']),
  sourceId: z.string().nullable(),
  datasetVersion: z.number().int().nullable(),
  archivedAt: epochMs.nullable(),
});

const TemplateRow = z.strictObject({
  id,
  name: z.string(),
  label: z.string(),
  labelKey: z.string(),
  slots: z.array(templateSlot),
  createdAt: epochMs,
  updatedAt: epochMs,
});

const SessionExerciseRow = z.strictObject({
  id,
  sessionId: id,
  exerciseId: id,
  order: z.number().int().nonnegative(),
  slotId: z.string().nullable(),
  swappedFromExerciseId: z.string().nullable(),
});

const SetRow = z.strictObject({
  id,
  sessionId: id,
  sessionExerciseId: id,
  exerciseId: id,
  index: z.number().int().nonnegative(),
  weightCentikg: centikg,
  reps: z.number().int().nonnegative(),
  rirHalves: z.number().int().min(0).max(10),
  kind: setKind,
  loggedAt: epochMs,
});

const SessionRow = z.strictObject({
  id,
  label: z.string(),
  labelKey: z.string(),
  status: z.enum(['active', 'finished']),
  startedAt: epochMs,
  endedAt: epochMs.nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  localDate,
  timezone: z.string(),
  sourceTemplateId: z.string().nullable(),
  baseSlots: z.array(templateSlot).nullable(),
  baseTemplateUpdatedAt: epochMs.nullable(),
  sessionExercises: z.array(SessionExerciseRow),
  sets: z.array(SetRow),
});

const BodyweightRow = z.strictObject({
  id,
  measuredAt: epochMs,
  weightCentikg: centikg,
});

const BUNDLED_PREFIX = 'bundled:';

const BackupObject = z.strictObject({
  app: z.literal('training'),
  formatVersion: z.literal(CURRENT_FORMAT_VERSION),
  exportedAt: epochMs,
  appVersion: z.string(),
  datasetVersion: z.string().nullable(),
  timezone: z.string(),
  settings: z.record(z.string(), z.json()),
  exercises: z.array(ExerciseRow),
  templates: z.array(TemplateRow),
  sessions: z.array(SessionRow),
  bodyweights: z.array(BodyweightRow),
});

/** Reports every id that appears more than once, with the path of the repeat. */
function addDuplicateIdIssues(
  ctx: z.RefinementCtx,
  rows: readonly { id: string }[],
  seen: Set<string>,
  pathOf: (index: number) => (string | number)[],
  table: string,
): void {
  rows.forEach((row, index) => {
    if (seen.has(row.id)) {
      ctx.addIssue({
        code: 'custom',
        message: `Duplicate ${table} id "${row.id}"`,
        path: [...pathOf(index), 'id'],
      });
    }
    seen.add(row.id);
  });
}

export const BackupSchema = BackupObject.superRefine((backup, ctx) => {
  // (a) Duplicate ids, per table. Nested tables are unique across the whole file.
  addDuplicateIdIssues(ctx, backup.exercises, new Set(), (i) => ['exercises', i], 'exercise');
  addDuplicateIdIssues(ctx, backup.templates, new Set(), (i) => ['templates', i], 'template');
  addDuplicateIdIssues(ctx, backup.sessions, new Set(), (i) => ['sessions', i], 'session');
  addDuplicateIdIssues(ctx, backup.bodyweights, new Set(), (i) => ['bodyweights', i], 'bodyweight');
  const seenSessionExerciseIds = new Set<string>();
  const seenSetIds = new Set<string>();
  backup.sessions.forEach((session, s) => {
    addDuplicateIdIssues(
      ctx,
      session.sessionExercises,
      seenSessionExerciseIds,
      (i) => ['sessions', s, 'sessionExercises', i],
      'session exercise',
    );
    addDuplicateIdIssues(ctx, session.sets, seenSetIds, (i) => ['sessions', s, 'sets', i], 'set');
  });

  // (e) An exercise reference must name a custom exercise stored in the file or carry the
  // bundled: prefix. Phase 1 cannot resolve bundled ids yet, so the prefix is trusted.
  const customExerciseIds = new Set(
    backup.exercises
      .filter((exercise) => exercise.source === 'custom')
      .map((exercise) => exercise.id),
  );
  const checkReference = (exerciseId: string, path: (string | number)[]): void => {
    if (!customExerciseIds.has(exerciseId) && !exerciseId.startsWith(BUNDLED_PREFIX)) {
      ctx.addIssue({
        code: 'custom',
        message: `Exercise "${exerciseId}" is neither a custom exercise in the file nor a bundled exercise`,
        path,
      });
    }
  };

  backup.templates.forEach((template, t) => {
    template.slots.forEach((slot, i) => {
      checkReference(slot.exerciseId, ['templates', t, 'slots', i, 'exerciseId']);
    });
  });

  backup.sessions.forEach((session, s) => {
    session.baseSlots?.forEach((slot, i) => {
      checkReference(slot.exerciseId, ['sessions', s, 'baseSlots', i, 'exerciseId']);
    });

    const exerciseBySessionExerciseId = new Map<string, string>();
    session.sessionExercises.forEach((sessionExercise, i) => {
      const path = ['sessions', s, 'sessionExercises', i];
      // (b) A nested row must belong to the session that contains it.
      if (sessionExercise.sessionId !== session.id) {
        ctx.addIssue({
          code: 'custom',
          message: `Session exercise "${sessionExercise.id}" names session "${sessionExercise.sessionId}" but sits inside session "${session.id}"`,
          path: [...path, 'sessionId'],
        });
      }
      checkReference(sessionExercise.exerciseId, [...path, 'exerciseId']);
      if (sessionExercise.swappedFromExerciseId !== null) {
        checkReference(sessionExercise.swappedFromExerciseId, [...path, 'swappedFromExerciseId']);
      }
      exerciseBySessionExerciseId.set(sessionExercise.id, sessionExercise.exerciseId);
    });

    session.sets.forEach((set, i) => {
      const path = ['sessions', s, 'sets', i];
      if (set.sessionId !== session.id) {
        ctx.addIssue({
          code: 'custom',
          message: `Set "${set.id}" names session "${set.sessionId}" but sits inside session "${session.id}"`,
          path: [...path, 'sessionId'],
        });
      }
      checkReference(set.exerciseId, [...path, 'exerciseId']);

      // (c) The session exercise must exist in the same session.
      const referencedExerciseId = exerciseBySessionExerciseId.get(set.sessionExerciseId);
      if (referencedExerciseId === undefined) {
        ctx.addIssue({
          code: 'custom',
          message: `Set "${set.id}" points at session exercise "${set.sessionExerciseId}", which is not in session "${session.id}"`,
          path: [...path, 'sessionExerciseId'],
        });
        return;
      }
      // (d) The duplicated exerciseId must agree with the row it references.
      if (referencedExerciseId !== set.exerciseId) {
        ctx.addIssue({
          code: 'custom',
          message: `Set "${set.id}" names exercise "${set.exerciseId}" but its session exercise "${set.sessionExerciseId}" is exercise "${referencedExerciseId}"`,
          path: [...path, 'exerciseId'],
        });
      }
    });
  });
});

export type Backup = z.infer<typeof BackupSchema>;

type ExerciseRowType = z.infer<typeof ExerciseRow>;
type TemplateRowType = z.infer<typeof TemplateRow>;
type SessionExerciseRowType = z.infer<typeof SessionExerciseRow>;
type SetRowType = z.infer<typeof SetRow>;
type SessionRowType = Omit<z.infer<typeof SessionRow>, 'sessionExercises' | 'sets'>;
type BodyweightRowType = z.infer<typeof BodyweightRow>;

type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type MustBeTrue<T extends true> = T;

/**
 * Compile-time two-way assignability between each row schema and its Dexie entity type, so the
 * Zod format and the database types cannot drift apart unnoticed.
 */
export type RowTypeDriftChecks = [
  MustBeTrue<Mutual<ExerciseRowType, Exercise>>,
  MustBeTrue<Mutual<TemplateRowType, Template>>,
  MustBeTrue<Mutual<SessionRowType, Session>>,
  MustBeTrue<Mutual<SessionExerciseRowType, SessionExercise>>,
  MustBeTrue<Mutual<SetRowType, SetEntry>>,
  MustBeTrue<Mutual<BodyweightRowType, Bodyweight>>,
];

export type BackupSessionRow = Backup['sessions'][number];

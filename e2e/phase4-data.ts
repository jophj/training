import type {
  Exercise,
  LoadType,
  Session,
  SessionExercise,
  SetEntry,
  SetKind,
  Template,
  TemplateSlot,
} from '../src/db/schema';
import { type AllData, buildBackup, toBackupJson } from '../src/domain/backup/serialize';
import { newId } from '../src/domain/ids';
import { normalizeKey } from '../src/domain/keys';
import { sessionDurationSeconds } from '../src/domain/session/sessionClock';
import { E2E_NOW } from './phase3-data';

// Fixtures for the Phase 4 specs (saved workouts and history). Like the Phase 3 fixtures they are
// built with the app's own serializer and go in through Settings -> Import data, so the real Zod
// validation and the real import path run. Only custom exercises are used: the bundled dataset is
// never touched. `importBackupFile`, `E2E_NOW` and the live-screen helpers come from phase3-data.

const MINUTE = 60_000;
const TIMEZONE = 'Europe/London';

export const HISTORY_BENCH = 'E2E Bench';
export const HISTORY_ROW = 'E2E Row';
/** The saved workout of the history fixture: label 'Pull', slots Bench and Row. */
export const HISTORY_WORKOUT = 'E2E Pull';

/** 40 characters, the longest a label can be. */
export const LONG_LABEL = 'Heavy lower body and accessories session';
export const LONG_SOURCE_NAME = 'E2E Long Exercise Name For Swap Source 1';
export const LONG_TARGET_NAME = 'E2E Long Exercise Name For Swap Target 2';
export const LONG_WORKOUT = 'E2E Long Template Name Wraps Beyond Rows';
export const LONG_LEG_PRESS = 'E2E Leg Press';

interface SetSeed {
  kg: number;
  reps: number;
  rir: number;
  kind?: SetKind;
}

interface Block {
  exercise: Exercise;
  sets: SetSeed[];
  /** The saved-workout slot the card came from (a session started from a workout). */
  slotId?: string;
  /** The exercise the card replaced (a swap). */
  swappedFrom?: Exercise;
}

function customExercise(name: string, loadType: LoadType, primaryMuscle: string): Exercise {
  return {
    id: newId(),
    name,
    nameKey: normalizeKey(name),
    equipment: null,
    primaryMuscle,
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

function buildTemplate(name: string, label: string, exercises: Exercise[], at: number): Template {
  return {
    id: newId(),
    name,
    label,
    labelKey: normalizeKey(label),
    slots: exercises.map((exercise) => ({ slotId: newId(), exerciseId: exercise.id })),
    createdAt: at,
    updatedAt: at,
  };
}

interface SessionSeed {
  label: string;
  startedAt: number;
  localDate: string;
  blocks: Block[];
  /** Finished sessions only: minutes from start to the stored end. */
  durationMinutes?: number;
  /** An active session that started from this saved workout, with `baseSlots` as it was then. */
  source?: { template: Template; baseSlots: TemplateSlot[] };
}

function buildSession(seed: SessionSeed): {
  session: Session;
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
} {
  const { label, startedAt, localDate, blocks, durationMinutes, source } = seed;
  const finished = durationMinutes !== undefined;
  const session: Session = {
    id: newId(),
    label,
    labelKey: normalizeKey(label),
    status: finished ? 'finished' : 'active',
    startedAt,
    endedAt: finished ? startedAt + durationMinutes * MINUTE : null,
    durationSeconds: finished
      ? sessionDurationSeconds(startedAt, startedAt + durationMinutes * MINUTE)
      : null,
    localDate,
    timezone: TIMEZONE,
    sourceTemplateId: source ? source.template.id : null,
    baseSlots: source ? source.baseSlots : null,
    baseTemplateUpdatedAt: source ? source.template.updatedAt : null,
  };
  const sessionExercises: SessionExercise[] = [];
  const sets: SetEntry[] = [];
  let loggedAt = startedAt;
  blocks.forEach((block, order) => {
    const sessionExercise: SessionExercise = {
      id: newId(),
      sessionId: session.id,
      exerciseId: block.exercise.id,
      order,
      slotId: block.slotId ?? null,
      swappedFromExerciseId: block.swappedFrom ? block.swappedFrom.id : null,
    };
    sessionExercises.push(sessionExercise);
    block.sets.forEach((entry, index) => {
      loggedAt += 2 * MINUTE;
      sets.push({
        id: newId(),
        sessionId: session.id,
        sessionExerciseId: sessionExercise.id,
        exerciseId: block.exercise.id,
        index,
        weightCentikg: Math.round(entry.kg * 100),
        reps: entry.reps,
        rirHalves: Math.round(entry.rir * 2),
        kind: entry.kind ?? 'normal',
        loggedAt,
      });
    });
  });
  return { session, sessionExercises, sets };
}

function toJson(data: AllData): string {
  return toBackupJson(
    buildBackup(data, { exportedAt: E2E_NOW.getTime(), appVersion: 'e2e', timezone: 'UTC' }),
  );
}

type Built = ReturnType<typeof buildSession>;

function dataOf(exercises: Exercise[], templates: Template[], built: Built[]): AllData {
  return {
    exercises,
    templates,
    sessions: built.map((entry) => entry.session),
    sessionExercises: built.flatMap((entry) => entry.sessionExercises),
    sets: built.flatMap((entry) => entry.sets),
    settings: [],
  };
}

/**
 * Two custom external exercises, two finished sessions and one saved workout.
 *  - 'Pull', Tue 1 Dec 2026 18:00: E2E Bench 80x8 RIR 2 and 80x8 RIR 1, E2E Row 60x10 RIR 2 and
 *    60x10 RIR 1; 4 working sets, 2,480 kg, 58 min.
 *  - 'Push', Mon 30 Nov 2026 18:00: E2E Bench 70x10 RIR 2, three sets; 2,100 kg, 45 min.
 *  - 'E2E Pull', label 'Pull', slots E2E Bench then E2E Row.
 * The two Row sets differ in RIR, so a deleted first set shows as a renumbering.
 */
export function historyBackup(): string {
  const bench = customExercise(HISTORY_BENCH, 'external', 'chest');
  const row = customExercise(HISTORY_ROW, 'external', 'lats');
  const pull = buildSession({
    label: 'Pull',
    startedAt: new Date('2026-12-01T18:00:00Z').getTime(),
    localDate: '2026-12-01',
    durationMinutes: 58,
    blocks: [
      {
        exercise: bench,
        sets: [
          { kg: 80, reps: 8, rir: 2 },
          { kg: 80, reps: 8, rir: 1 },
        ],
      },
      {
        exercise: row,
        sets: [
          { kg: 60, reps: 10, rir: 2 },
          { kg: 60, reps: 10, rir: 1 },
        ],
      },
    ],
  });
  const push = buildSession({
    label: 'Push',
    startedAt: new Date('2026-11-30T18:00:00Z').getTime(),
    localDate: '2026-11-30',
    durationMinutes: 45,
    blocks: [
      {
        exercise: bench,
        sets: [
          { kg: 70, reps: 10, rir: 2 },
          { kg: 70, reps: 10, rir: 2 },
          { kg: 70, reps: 10, rir: 2 },
        ],
      },
    ],
  });
  const workout = buildTemplate(
    HISTORY_WORKOUT,
    'Pull',
    [bench, row],
    new Date('2026-11-20T10:00:00Z').getTime(),
  );
  return toJson(dataOf([bench, row], [workout], [pull, push]));
}

/**
 * The 360 px fixture, in three parts:
 *  - a finished session with a 40-character label, twelve 95 kg x 10 sets on one card (11,400 kg)
 *    and a 72 minute duration: the newest finished session, so it is Train's last-session card,
 *    the top history row and a detail whose Add set sheet reads 'Add set 13';
 *  - a saved workout with a 40-character name and one slot (a 40-character exercise);
 *  - an active session from that workout whose card swapped that exercise for another
 *    40-character one and logged a set, so its Finish sheet offers 'Replace {old} with {new}'.
 */
export function narrowHistoryBackup(): string {
  const press = customExercise(LONG_LEG_PRESS, 'external', 'quadriceps');
  const source = customExercise(LONG_SOURCE_NAME, 'external', 'lats');
  const target = customExercise(LONG_TARGET_NAME, 'external', 'lats');

  const long = buildSession({
    label: LONG_LABEL,
    startedAt: new Date('2026-12-04T18:00:00Z').getTime(),
    localDate: '2026-12-04',
    durationMinutes: 72,
    blocks: [
      { exercise: press, sets: Array.from({ length: 12 }, () => ({ kg: 95, reps: 10, rir: 2 })) },
    ],
  });

  const workout = buildTemplate(
    LONG_WORKOUT,
    'Legs',
    [source],
    new Date('2026-11-20T10:00:00Z').getTime(),
  );
  const slot = workout.slots[0];
  if (slot === undefined) throw new Error('fixture workout has no slot');
  const active = buildSession({
    label: 'Legs',
    startedAt: E2E_NOW.getTime() - 40 * MINUTE,
    localDate: '2026-12-05',
    blocks: [
      {
        exercise: target,
        slotId: slot.slotId,
        swappedFrom: source,
        sets: [{ kg: 50, reps: 10, rir: 2 }],
      },
    ],
    source: { template: workout, baseSlots: workout.slots },
  });

  return toJson(dataOf([press, source, target], [workout], [long, active]));
}

/**
 * The 360 px fixture of the recap backstops: one exercise (E2E Leg Press, external, quadriceps) and
 * two finished sessions that share the 40-character label, so the newer one has a baseline.
 *  - A, Wed 2 Dec 2026 18:00: 11 sets of 95 kg x 10 RIR 2 plus 1 set of 65.5 kg x 10 RIR 0, 60 min.
 *  - B, Thu 3 Dec 2026 18:00: 11 sets of 100 kg x 10 RIR 2 plus 1 set of 134.5 kg x 10 RIR 0, 60 min.
 * The recap spec relies on every line of this derivation:
 *  - Volume (every set is a working set; RIR does not enter volume): A = 11 x 95 x 10 + 65.5 x 10 =
 *    10,450 + 655 = 11,105 kg; B = 11 x 100 x 10 + 134.5 x 10 = 11,000 + 1,345 = 12,345 kg; B - A =
 *    1,240. B's exercise card therefore reads '12,345' with '+1,240'.
 *  - e1RM eligibility (STAT-02, `e1rmEligible`: reps + RIR at most 10): every 95 kg and 100 kg set
 *    has 10 + 2 = 12 and is not eligible. A's only eligible set is 65.5 kg x 10 RIR 0 (10 + 0 = 10,
 *    e1RM 87.3); B's only eligible set is 134.5 kg x 10 RIR 0 (e1RM 179.3). A's earlier best is
 *    non-null and lower, so B's set 12 gets 'Best e1RM' (a strict gain over a non-null earlier best,
 *    D-08).
 *  - Heaviest working set: A's heaviest is 95 kg x 10; B's 134.5 kg x 10 is heavier, so the same
 *    set 12 also gets 'Heaviest set' (D-04). Its row name is
 *    'Set 12: 134.5 kg x 10, RIR 0, best e1RM, heaviest set'.
 */
export function recapNarrowBackup(): string {
  const press = customExercise(LONG_LEG_PRESS, 'external', 'quadriceps');
  const sessionOf = (
    startedAt: string,
    localDate: string,
    main: number,
    last: { kg: number; rir: number },
  ) =>
    buildSession({
      label: LONG_LABEL,
      startedAt: new Date(startedAt).getTime(),
      localDate,
      durationMinutes: 60,
      blocks: [
        {
          exercise: press,
          sets: [
            ...Array.from({ length: 11 }, () => ({ kg: main, reps: 10, rir: 2 })),
            { kg: last.kg, reps: 10, rir: last.rir },
          ],
        },
      ],
    });
  const first = sessionOf('2026-12-02T18:00:00Z', '2026-12-02', 95, { kg: 65.5, rir: 0 });
  const second = sessionOf('2026-12-03T18:00:00Z', '2026-12-03', 100, { kg: 134.5, rir: 0 });
  return toJson(dataOf([press], [], [first, second]));
}

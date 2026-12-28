import { bundledExerciseId } from '../app/commands/seedExercises';
import { newId } from '../domain/ids';
import { cleanLabel, normalizeKey } from '../domain/keys';
import { localDay, localDaysBetween } from '../domain/time';
import type {
  Session,
  SessionExercise,
  SetEntry,
  Template,
  TemplateSlot,
  TrainingDb,
} from './schema';
import { BODYWEIGHT_SETTING_KEY } from './settingsRepo';

/**
 * Sample data for the dev server and for the __DEMO__ builds: the demo at /training/demo/ and the PR
 * previews at /training/pr-<n>/.
 * main.tsx imports this module only behind `import.meta.env.DEV || __DEMO__`, so the standard PWA
 * and Android builds do not contain it, and scripts/check-pages-build.mjs fails the Pages build if
 * they do. It seeds only a database with no session, no template and no bodyweight setting yet, so
 * real data is never mixed with sample data. On later starts it only moves the sample sessions
 * forward in time (refreshSampleDates), so the samples never go stale. Reset with
 * indexedDB.deleteDatabase('training') on the dev server, or delete the demo release database.
 *
 * The console.error literal near the end of this file is the bundle marker that
 * scripts/check-pages-build.mjs searches for. Keep the two in sync.
 */

interface Lift {
  /** Upstream id in the bundled catalogue. */
  id: string;
  /** Starting working weight in kg (week 0) and the kg added per week. */
  start: number;
  weekly: number;
  sets: number;
  reps: number;
}

interface Routine {
  label: string;
  /** Day of week: 1 = Monday. */
  weekday: number;
  lifts: Lift[];
}

const ROUTINES: readonly Routine[] = [
  {
    label: 'Push',
    weekday: 1,
    lifts: [
      { id: 'Barbell_Bench_Press_-_Medium_Grip', start: 80, weekly: 1.25, sets: 4, reps: 6 },
      { id: 'Dumbbell_Shoulder_Press', start: 26, weekly: 0.5, sets: 3, reps: 8 },
      { id: 'Incline_Dumbbell_Press', start: 30, weekly: 0.5, sets: 3, reps: 10 },
      { id: 'Triceps_Pushdown', start: 35, weekly: 1.25, sets: 3, reps: 12 },
    ],
  },
  {
    label: 'Pull',
    weekday: 3,
    lifts: [
      { id: 'Bent_Over_Barbell_Row', start: 70, weekly: 1.25, sets: 4, reps: 8 },
      { id: 'Full_Range-Of-Motion_Lat_Pulldown', start: 60, weekly: 1.25, sets: 3, reps: 10 },
      { id: 'Face_Pull', start: 25, weekly: 0.75, sets: 3, reps: 15 },
      { id: 'Dumbbell_Bicep_Curl', start: 14, weekly: 0.25, sets: 3, reps: 12 },
    ],
  },
  {
    label: 'Legs',
    weekday: 5,
    lifts: [
      { id: 'Barbell_Squat', start: 100, weekly: 2.5, sets: 4, reps: 5 },
      { id: 'Romanian_Deadlift', start: 90, weekly: 1.25, sets: 3, reps: 8 },
      { id: 'Leg_Press', start: 160, weekly: 2.5, sets: 3, reps: 10 },
      { id: 'Seated_Leg_Curl', start: 45, weekly: 1.25, sets: 3, reps: 12 },
    ],
  },
];

const WEEKS = 8;
const DAY_MS = 86_400_000;

/** Deterministic pseudo-random in [0, 1): the same seed gives the same data on every machine. */
function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to the 0.25 kg step the kg wheel uses, as centi-kg. */
function toCentikg(kg: number): number {
  return Math.round(kg * 4) * 25;
}

/** Local midnight of the most recent given weekday on or before `from`. */
function lastWeekday(from: Date, weekday: number): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (d.getDay() !== weekday % 7) d.setDate(d.getDate() - 1);
  return d;
}

export type DevSeedOutcome =
  | { kind: 'seeded' | 'refreshed'; sessions: number }
  | { kind: 'skipped' };

/** The `sampleData` meta row. */
interface SampleData {
  sessionIds: string[];
  /** When the sample dates were last brought up to date. */
  refreshedAt: number;
}

/** The same local time of day, `days` calendar days later. */
function addDays(ms: number, days: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Weekly repeats of `startedAt` that fell due after `since`, up to and including `nowMs`. */
function weeksDue(startedAt: number, since: number, nowMs: number): number {
  const repeat = (week: number) => addDays(startedAt, week * 7);
  let week = Math.max(1, Math.floor(localDaysBetween(startedAt, since) / 7));
  while (repeat(week) <= since) week++;
  const first = week;
  while (repeat(week) <= nowMs) week++;
  return week - first;
}

/**
 * Moves each sample session forward by the weeks that passed since the last refresh, so an old
 * database shows workouts as recent as a new one. Only sessions created by the seed move, together
 * with their sets. Edits to them, deletions and everything the user added are kept.
 */
async function refreshSampleDates(database: TrainingDb, nowMs: number): Promise<DevSeedOutcome> {
  return database.transaction(
    'rw',
    [database.meta, database.sessions, database.sets],
    async (): Promise<DevSeedOutcome> => {
      const samples = (await database.meta.get('sampleData'))?.value as SampleData | undefined;
      if (!samples || nowMs <= samples.refreshedAt) return { kind: 'skipped' };

      let moved = 0;
      for (const session of await database.sessions.bulkGet(samples.sessionIds)) {
        if (!session) continue;
        const days = 7 * weeksDue(session.startedAt, samples.refreshedAt, nowMs);
        if (days === 0) continue;
        const startedAt = addDays(session.startedAt, days);
        await database.sessions.update(session.id, {
          startedAt,
          endedAt: session.endedAt === null ? null : addDays(session.endedAt, days),
          localDate: localDay(new Date(startedAt)),
        });
        await database.sets
          .where('sessionId')
          .equals(session.id)
          .modify((set) => {
            set.loggedAt = addDays(set.loggedAt, days);
          });
        moved++;
      }
      await database.meta.put({ key: 'sampleData', value: { ...samples, refreshedAt: nowMs } });
      return moved > 0 ? { kind: 'refreshed', sessions: moved } : { kind: 'skipped' };
    },
  );
}

async function hasWorkoutData(database: TrainingDb): Promise<boolean> {
  const [sessions, templates, bodyweight] = await Promise.all([
    database.sessions.count(),
    database.templates.count(),
    database.settings.get(BODYWEIGHT_SETTING_KEY),
  ]);
  return sessions > 0 || templates > 0 || bodyweight !== undefined;
}

/**
 * Seeds eight weeks of a push / pull / legs split, three saved workouts and a bodyweight setting.
 * A database that already holds data only gets its sample dates refreshed. Needs the bundled
 * exercise catalogue; a lift missing from it is left out. `now` is injectable for tests. Never
 * throws.
 */
export async function seedDevData(
  database: TrainingDb,
  now: () => number = Date.now,
): Promise<DevSeedOutcome> {
  try {
    const nowMs = now();
    if (await hasWorkoutData(database)) return await refreshSampleDates(database, nowMs);

    const today = new Date(nowMs);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const random = rng(20261205);

    const wanted = new Set(ROUTINES.flatMap((r) => r.lifts.map((l) => bundledExerciseId(l.id))));
    const present = new Set(
      (await database.exercises.bulkGet([...wanted])).flatMap((e) => (e ? [e.id] : [])),
    );
    if (present.size === 0) return { kind: 'skipped' };

    const sessions: Session[] = [];
    const sessionExercises: SessionExercise[] = [];
    const sets: SetEntry[] = [];
    const templates: Template[] = [];

    for (const routine of ROUTINES) {
      const lifts = routine.lifts.filter((l) => present.has(bundledExerciseId(l.id)));
      const slots: TemplateSlot[] = lifts.map((l) => ({
        slotId: newId(),
        exerciseId: bundledExerciseId(l.id),
      }));
      const templateId = newId();
      const label = cleanLabel(routine.label);
      templates.push({
        id: templateId,
        name: label,
        label,
        labelKey: normalizeKey(label),
        slots,
        createdAt: nowMs - WEEKS * 7 * DAY_MS,
        updatedAt: nowMs - WEEKS * 7 * DAY_MS,
      });

      const latest = lastWeekday(today, routine.weekday);
      for (let week = WEEKS - 1; week >= 0; week--) {
        const day = new Date(latest);
        day.setDate(day.getDate() - week * 7);
        // Hit rate of about 90 %: a missed day leaves a gap in the attendance view.
        if (random() > 0.9) continue;
        const startedAt = day.getTime() + (17 * 60 + Math.floor(random() * 90)) * 60_000;
        if (startedAt > nowMs) continue;

        const sessionId = newId();
        let cursor = startedAt;
        let order = 0;
        const progress = WEEKS - 1 - week;
        for (const lift of lifts) {
          const sessionExerciseId = newId();
          sessionExercises.push({
            id: sessionExerciseId,
            sessionId,
            exerciseId: bundledExerciseId(lift.id),
            order: order++,
            slotId: slots[lifts.indexOf(lift)]?.slotId ?? null,
            swappedFromExerciseId: null,
          });
          const weightKg = lift.start + lift.weekly * progress;
          for (let index = 0; index < lift.sets; index++) {
            // Later sets lose a rep now and then; reps in reserve shrink as the sets go on.
            const reps = Math.max(1, lift.reps - (index > 1 && random() > 0.5 ? 1 : 0));
            const rirHalves = Math.max(0, 6 - index * 2 + (random() > 0.6 ? 1 : 0));
            cursor += (90 + Math.floor(random() * 60)) * 1000;
            sets.push({
              id: newId(),
              sessionId,
              sessionExerciseId,
              exerciseId: bundledExerciseId(lift.id),
              index,
              weightCentikg: toCentikg(weightKg),
              reps,
              rirHalves,
              kind: 'normal',
              loggedAt: cursor,
            });
          }
          cursor += 120_000;
        }
        sessions.push({
          id: sessionId,
          label,
          labelKey: normalizeKey(label),
          status: 'finished',
          startedAt,
          endedAt: cursor,
          durationSeconds: Math.round((cursor - startedAt) / 1000),
          localDate: localDay(new Date(startedAt)),
          timezone,
          sourceTemplateId: templateId,
          baseSlots: slots,
          baseTemplateUpdatedAt: nowMs - WEEKS * 7 * DAY_MS,
        });
      }
    }

    return await database.transaction(
      'rw',
      [
        database.templates,
        database.sessions,
        database.sessionExercises,
        database.sets,
        database.settings,
        database.meta,
      ],
      async (): Promise<DevSeedOutcome> => {
        // Another tab may have populated this release's database while we built the samples.
        if (await hasWorkoutData(database)) return { kind: 'skipped' };
        await database.templates.bulkAdd(templates);
        await database.sessions.bulkAdd(sessions);
        await database.sessionExercises.bulkAdd(sessionExercises);
        await database.sets.bulkAdd(sets);
        await database.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: toCentikg(83.4) });
        const samples: SampleData = {
          sessionIds: sessions.map(({ id }) => id),
          refreshedAt: nowMs,
        };
        await database.meta.put({ key: 'sampleData', value: samples });
        return { kind: 'seeded', sessions: sessions.length };
      },
    );
  } catch (error) {
    console.error('dev seed failed', error instanceof Error ? error.name : 'Error');
    return { kind: 'skipped' };
  }
}

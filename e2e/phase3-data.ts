import { expect, type Page } from '@playwright/test';
import type {
  Bodyweight,
  Exercise,
  LoadType,
  Session,
  SessionExercise,
  SetEntry,
  SetKind,
} from '../src/db/schema';
import { type AllData, buildBackup, toBackupJson } from '../src/domain/backup/serialize';
import { newId } from '../src/domain/ids';
import { normalizeKey } from '../src/domain/keys';
import { sessionDurationSeconds } from '../src/domain/session/sessionClock';
import { dataCopy } from '../src/ui/copy/data';
import { loggingCopy } from '../src/ui/copy/logging';
import { sessionCopy } from '../src/ui/copy/session';
import { settingsCopy } from '../src/ui/copy/settings';

// Fixtures for the Phase 3 specs. Every fixture is built with the app's own serializer and goes
// in through Settings -> Import data, so the real Zod validation and the real import path run
// (T-03-18). Only custom exercises are used: the bundled dataset is never touched.

/** The browser clock the specs install before the first navigation. No year shows for 30 Nov. */
export const E2E_NOW = new Date('2026-12-05T10:00:00');

const MINUTE = 60_000;
const BASELINE_TIMEZONE = 'Europe/London';

export const BENCH_NAME = 'E2E Bench';
export const LEG_PRESS_NAME = 'E2E Leg Press';
export const DIP_NAME = 'E2E Weighted Dip';

interface SetSeed {
  kg: number;
  reps: number;
  rir: number;
  kind?: SetKind;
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

/** One session of `label` holding one block of sets per exercise, in the order given. */
function buildSession(options: {
  label: string;
  status: 'active' | 'finished';
  startedAt: number;
  localDate: string;
  timezone: string;
  blocks: { exercise: Exercise; sets: SetSeed[] }[];
}): { session: Session; sessionExercises: SessionExercise[]; sets: SetEntry[] } {
  const { label, status, startedAt, localDate, timezone, blocks } = options;
  const session: Session = {
    id: newId(),
    label,
    labelKey: normalizeKey(label),
    status,
    startedAt,
    endedAt: status === 'finished' ? startedAt + 60 * MINUTE : null,
    durationSeconds:
      status === 'finished' ? sessionDurationSeconds(startedAt, startedAt + 60 * MINUTE) : null,
    localDate,
    timezone,
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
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
      slotId: null,
      swappedFromExerciseId: null,
    };
    sessionExercises.push(sessionExercise);
    block.sets.forEach((seed, index) => {
      loggedAt += 2 * MINUTE;
      sets.push({
        id: newId(),
        sessionId: session.id,
        sessionExerciseId: sessionExercise.id,
        exerciseId: block.exercise.id,
        index,
        weightCentikg: Math.round(seed.kg * 100),
        reps: seed.reps,
        rirHalves: Math.round(seed.rir * 2),
        kind: seed.kind ?? 'normal',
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

function emptyData(): AllData {
  return {
    exercises: [],
    templates: [],
    sessions: [],
    sessionExercises: [],
    sets: [],
    bodyweights: [] as Bodyweight[],
    settings: [],
  };
}

/**
 * 'E2E Bench' (external) and a finished 'Push' session of Mon 30 Nov 2026 with working sets
 * 80x8 RIR 2, 80x8 RIR 1, 80x7 RIR 0.5, 77.5x6 RIR 0 (volume 2,305 kg, top e1RM 106.7 kg) and a
 * 40x10 warm-up after them, so the working sets stay set numbers 1 to 4 and the warm-up is row 5.
 */
export function volumeBackup(): string {
  const bench = customExercise(BENCH_NAME, 'external', 'chest');
  const last = buildSession({
    label: 'Push',
    status: 'finished',
    startedAt: new Date('2026-11-30T18:00:00Z').getTime(),
    localDate: '2026-11-30',
    timezone: BASELINE_TIMEZONE,
    blocks: [
      {
        exercise: bench,
        sets: [
          { kg: 80, reps: 8, rir: 2 },
          { kg: 80, reps: 8, rir: 1 },
          { kg: 80, reps: 7, rir: 0.5 },
          { kg: 77.5, reps: 6, rir: 0 },
          { kg: 40, reps: 10, rir: 3, kind: 'warmup' },
        ],
      },
    ],
  });
  return toJson({
    ...emptyData(),
    exercises: [bench],
    sessions: [last.session],
    sessionExercises: last.sessionExercises,
    sets: last.sets,
  });
}

/**
 * An ACTIVE 'Pull' session and a finished 'Pull' baseline, built so the session card reads
 * '12,345', '/ 13,775 kg' and '1,430 to go'. 'E2E Weighted Dip' is a bodyweight exercise with no
 * bodyweight entry anywhere, so only added load counts: last time 12.5 kg x 10 (125 kg), now
 * 112.5 kg x 10 (1,125 kg). 'E2E Leg Press' carries the rest: 11,220 now, 13,650 last time.
 * The dip block is logged last, so its card opens expanded.
 */
export function narrowBackup(): string {
  const press = customExercise(LEG_PRESS_NAME, 'external', 'quadriceps');
  const dip = customExercise(DIP_NAME, 'bodyweight', 'triceps');
  const baseline = buildSession({
    label: 'Pull',
    status: 'finished',
    startedAt: new Date('2026-11-30T18:00:00Z').getTime(),
    localDate: '2026-11-30',
    timezone: BASELINE_TIMEZONE,
    blocks: [
      {
        exercise: press,
        sets: [
          { kg: 250, reps: 12, rir: 2 },
          { kg: 250, reps: 12, rir: 2 },
          { kg: 250, reps: 12, rir: 1 },
          { kg: 232.5, reps: 20, rir: 0 },
        ],
      },
      { exercise: dip, sets: [{ kg: 12.5, reps: 10, rir: 2 }] },
    ],
  });
  const active = buildSession({
    label: 'Pull',
    status: 'active',
    startedAt: E2E_NOW.getTime() - 40 * MINUTE,
    localDate: '2026-12-05',
    timezone: BASELINE_TIMEZONE,
    blocks: [
      {
        exercise: press,
        sets: [
          { kg: 250, reps: 12, rir: 2 },
          { kg: 250, reps: 12, rir: 2 },
          { kg: 250, reps: 12, rir: 1 },
          { kg: 185, reps: 12, rir: 1 },
        ],
      },
      { exercise: dip, sets: [{ kg: 112.5, reps: 10, rir: 1 }] },
    ],
  });
  return toJson({
    ...emptyData(),
    exercises: [press, dip],
    sessions: [baseline.session, active.session],
    sessionExercises: [...baseline.sessionExercises, ...active.sessionExercises],
    sets: [...baseline.sets, ...active.sets],
  });
}

/**
 * Settings -> Import data with a file chooser, confirmed (the pre-import snapshot is a download
 * made first on the web), then waits for the completion line.
 */
export async function importBackupFile(page: Page, json: string): Promise<void> {
  const sessions = (JSON.parse(json) as { sessions: unknown[] }).sessions.length;
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: settingsCopy.title })).toBeVisible();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: dataCopy.import.button }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'training-backup-2026-12-05.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json, 'utf8'),
  });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: dataCopy.import.confirm }).click();
  await downloadPromise;
  await expect(page.getByText(dataCopy.import.done(sessions))).toBeVisible();
}

// Live-screen helpers shared by the Phase 3 specs.

export function wheel(page: Page, name: string) {
  return page.getByRole('spinbutton', { name, exact: true });
}

/** The Log button of the open sheet: 'Log 82.5 × 7 · RIR 0.5'. */
export function sheetLogButton(page: Page) {
  return page.getByRole('button', { name: /^Log [\d.]+ × \d+ · RIR [\d.]+$/ });
}

export function setRows(page: Page) {
  return page.getByRole('listitem');
}

export async function wheelValue(page: Page, name: string): Promise<number> {
  return Number(await wheel(page, name).getAttribute('aria-valuenow'));
}

/**
 * Train -> Start session (one tap, no label), then the label through the session menu and
 * `exerciseName` found by typing in Add exercise and picked from the results. The session ends up
 * labelled `label` with that exercise as its first card.
 */
export async function startSession(page: Page, label: string, exerciseName: string) {
  await page.goto('./#/');
  await page.getByRole('button', { name: sessionCopy.train.improviseName, exact: true }).tap();
  await expect(page).toHaveURL(/#\/session$/);
  await page.getByRole('button', { name: sessionCopy.header.menu }).tap();
  await page.getByRole('menuitem', { name: sessionCopy.header.addLabel }).tap();
  const labelField = page.getByLabel(sessionCopy.start.labelField);
  await labelField.fill(label);
  await page.getByRole('button', { name: sessionCopy.label.save }).tap();
  await expect(labelField).toHaveCount(0);
  await page.getByRole('button', { name: sessionCopy.card.add }).tap();
  await page.getByRole('textbox', { name: sessionCopy.start.exerciseField }).fill(exerciseName);
  await page
    .getByRole('button', { name: new RegExp(`^${exerciseName}`) })
    .first()
    .tap();
}

export async function openLogSheet(page: Page, n: number) {
  await page.getByRole('button', { name: sessionCopy.card.logSet(n) }).tap();
  await expect(wheel(page, loggingCopy.wheelNames.reps)).toBeVisible();
  await expect(sheetLogButton(page)).toBeVisible();
  // The sheet slides in; let it come to rest before anything is tapped on it.
  await page.waitForTimeout(400);
}

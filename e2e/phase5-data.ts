import { expect, type Locator, type Page } from '@playwright/test';
import type {
  Exercise,
  LoadType,
  Session,
  SessionExercise,
  SetEntry,
  SetKind,
} from '../src/db/schema';
import { BODYWEIGHT_SETTING_KEY, readBodyweightCentikg } from '../src/db/settingsRepo';
import { type AllData, buildBackup, toBackupJson } from '../src/domain/backup/serialize';
import { normalizeKey } from '../src/domain/keys';
import { sessionDurationSeconds } from '../src/domain/session/sessionClock';
import { bodyweightEntries } from '../src/domain/stats/bodyweight';
import { prepareStats, type StatsBase, type StatsInput } from '../src/domain/stats/statsBase';
import {
  isValidYmd,
  loadWindowStart,
  type RangeId,
  weekStart,
  type YMD,
} from '../src/domain/stats/weeks';
import { recapCopy } from '../src/ui/copy/recap';
import { sessionCopy } from '../src/ui/copy/session';
import { shellCopy } from '../src/ui/copy/shell';

// Fixtures and helpers for the Phase 5 specs (Stats and the exercise history page). Like the
// Phase 3 and 4 fixtures, the history is built with the app's own serializer and goes in through
// Settings -> Import data (`importBackupFile` in phase3-data), so the real validation and import
// path run. Only custom exercises are used: the bundled dataset is never touched. The specs pin the
// browser clock to PHASE5_NOW and the time zone to Europe/Rome, and compute every expected figure
// from `statsFixture()` with the domain functions, never from a typed-in number.

/**
 * The browser clock of the Phase 5 specs: Wednesday 9 Dec 2026, 18:00 in Rome. The explicit offset
 * keeps the Node runner's own zone from moving the wall clock the browser sees.
 */
export const PHASE5_NOW = new Date('2026-12-09T18:00:00+01:00');

/** The device date at PHASE5_NOW in Europe/Rome. */
export const PHASE5_TODAY: YMD = '2026-12-09';

export const PHASE5_TIMEZONE = 'Europe/Rome';

export const BENCH_NAME = 'E2E Bench';
export const ROW_NAME = 'E2E Row';
export const PULLUP_NAME = 'E2E Pull-up';
export const LEG_PRESS_NAME = 'E2E Leg Press';

export const BENCH_ID = 'e2e-ex-bench';
export const ROW_ID = 'e2e-ex-row';
export const PULLUP_ID = 'e2e-ex-pullup';
export const LEG_PRESS_ID = 'e2e-ex-legpress';

const MINUTE = 60_000;

export interface SetSeed {
  kg: number;
  reps: number;
  rir: number;
  kind?: SetKind;
}

function exercise(
  id: string,
  name: string,
  equipment: string,
  primaryMuscle: string,
  loadType: LoadType,
): Exercise {
  return {
    id,
    name,
    nameKey: normalizeKey(name),
    equipment,
    primaryMuscle,
    loadType,
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

const BENCH = exercise(BENCH_ID, BENCH_NAME, 'barbell', 'chest', 'external');
const ROW = exercise(ROW_ID, ROW_NAME, 'cable', 'lats', 'external');
const PULLUP = exercise(PULLUP_ID, PULLUP_NAME, 'body only', 'lats', 'bodyweight');
const LEG_PRESS = exercise(LEG_PRESS_ID, LEG_PRESS_NAME, 'machine', 'quadriceps', 'external');

/** The id of the fixture session of `date` (YYYY-MM-DD): a route-safe fixed string. */
export function sessionIdOf(date: YMD): string {
  return `e2e-s-${date}`;
}

interface BlockSeed {
  exercise: Exercise;
  sets: SetSeed[];
}

interface SessionSeed {
  id: string;
  label: string;
  date: YMD;
  startedAt: number;
  blocks: BlockSeed[];
}

/** 18:00 on `date` in Rome: UTC+2 until the clocks went back on 25 Oct 2026, UTC+1 after. */
function startOf(date: YMD): number {
  const offset = date <= '2026-10-25' ? '+02:00' : '+01:00';
  return new Date(`${date}T18:00:00${offset}`).getTime();
}

function buildSession(seed: SessionSeed): {
  session: Session;
  sessionExercises: SessionExercise[];
  sets: SetEntry[];
} {
  const session: Session = {
    id: seed.id,
    label: seed.label,
    labelKey: normalizeKey(seed.label),
    status: 'finished',
    startedAt: seed.startedAt,
    endedAt: seed.startedAt + 60 * MINUTE,
    durationSeconds: sessionDurationSeconds(seed.startedAt, seed.startedAt + 60 * MINUTE),
    localDate: seed.date,
    timezone: PHASE5_TIMEZONE,
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  const sessionExercises: SessionExercise[] = [];
  const sets: SetEntry[] = [];
  let loggedAt = seed.startedAt;
  seed.blocks.forEach((block, order) => {
    const sessionExercise: SessionExercise = {
      id: `${seed.id}-x${order}`,
      sessionId: seed.id,
      exerciseId: block.exercise.id,
      order,
      slotId: null,
      swappedFromExerciseId: null,
    };
    sessionExercises.push(sessionExercise);
    block.sets.forEach((entry, index) => {
      loggedAt += 2 * MINUTE;
      sets.push({
        id: `${sessionExercise.id}-s${index}`,
        sessionId: seed.id,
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

/** Bench sessions: three sets at RIR 2, 2, 3, one at 3.5, then a warm-up (so working sets are 1-4). */
function pushBlocks(benchKg: number): BlockSeed[] {
  return [
    {
      exercise: BENCH,
      sets: [
        { kg: benchKg, reps: 8, rir: 2 },
        { kg: benchKg, reps: 8, rir: 2 },
        { kg: benchKg, reps: 7, rir: 3 },
        { kg: benchKg - 10, reps: 6, rir: 3.5 },
        { kg: 40, reps: 10, rir: 3, kind: 'warmup' },
      ],
    },
    {
      // Five-digit weekly volume (21,900 kg a session) for the 360 px muscle value block. Over 10
      // effective reps, so none of these sets is e1RM-eligible; two are above the default hard-set
      // threshold.
      exercise: LEG_PRESS,
      sets: [
        { kg: 300, reps: 15, rir: 2 },
        { kg: 300, reps: 15, rir: 2 },
        { kg: 300, reps: 15, rir: 3 },
        { kg: 280, reps: 15, rir: 4 },
        { kg: 280, reps: 15, rir: 4 },
      ],
    },
  ];
}

const FIXTURE_SEEDS: Omit<SessionSeed, 'id' | 'startedAt'>[] = [
  { date: '2026-10-12', label: 'Push', blocks: pushBlocks(70) },
  {
    date: '2026-10-19',
    label: 'Pull',
    blocks: [
      {
        exercise: ROW,
        sets: [
          { kg: 50, reps: 8, rir: 2 },
          { kg: 50, reps: 8, rir: 2 },
          { kg: 50, reps: 7, rir: 3 },
        ],
      },
      {
        exercise: PULLUP,
        sets: [
          { kg: 0, reps: 6, rir: 2 },
          { kg: 0, reps: 6, rir: 2 },
          { kg: 0, reps: 5, rir: 3 },
          { kg: 0, reps: 5, rir: 4, kind: 'warmup' },
        ],
      },
    ],
  },
  { date: '2026-11-02', label: 'Push', blocks: pushBlocks(72.5) },
  {
    // Every working set at RIR 4: the one session whose average RIR is above 3.
    date: '2026-11-09',
    label: 'Pull',
    blocks: [
      {
        exercise: ROW,
        sets: [
          { kg: 50, reps: 6, rir: 4 },
          { kg: 50, reps: 6, rir: 4 },
          { kg: 50, reps: 6, rir: 4 },
        ],
      },
      {
        exercise: PULLUP,
        sets: [
          { kg: 0, reps: 5, rir: 4 },
          { kg: 0, reps: 5, rir: 4 },
          { kg: 0, reps: 5, rir: 4 },
        ],
      },
    ],
  },
  { date: '2026-11-16', label: 'Push', blocks: pushBlocks(75) },
  {
    // Two short extra sessions make the week of 2026-11-16 a three-session week, so the weekly
    // target (3 or 4) decides whether that week is at target.
    date: '2026-11-19',
    label: 'Pull',
    blocks: [
      {
        exercise: ROW,
        sets: [
          { kg: 50, reps: 8, rir: 2 },
          { kg: 50, reps: 8, rir: 2 },
        ],
      },
    ],
  },
  {
    date: '2026-11-21',
    label: 'Push',
    blocks: [
      {
        exercise: BENCH,
        sets: [
          { kg: 65, reps: 8, rir: 2 },
          { kg: 65, reps: 8, rir: 2 },
        ],
      },
    ],
  },
  {
    date: '2026-11-23',
    label: 'Pull',
    blocks: [
      {
        exercise: ROW,
        sets: [
          { kg: 52.5, reps: 8, rir: 2 },
          { kg: 52.5, reps: 8, rir: 2 },
          { kg: 52.5, reps: 7, rir: 3 },
        ],
      },
      {
        exercise: PULLUP,
        sets: [
          { kg: 5, reps: 6, rir: 2 },
          { kg: 5, reps: 6, rir: 2 },
          { kg: 5, reps: 5, rir: 3 },
        ],
      },
    ],
  },
  { date: '2026-11-30', label: 'Push', blocks: pushBlocks(77.5) },
  {
    // The current week. Set 1 of Row is its top set (57.5 x 6, RIR 2: 8 effective reps against 8
    // and 8.5 at a lighter load), and one more rep keeps it e1RM-eligible, so an edit of that set
    // moves the Row figures.
    date: '2026-12-07',
    label: 'Pull',
    blocks: [
      {
        exercise: ROW,
        sets: [
          { kg: 57.5, reps: 6, rir: 2 },
          { kg: 55, reps: 6, rir: 2 },
          { kg: 55, reps: 6, rir: 2.5 },
          { kg: 30, reps: 10, rir: 3, kind: 'warmup' },
        ],
      },
      {
        // The best set reads 'BW+12.5 × 6 · RIR 0.5': the long best line of the 360 px E1rmRow.
        exercise: PULLUP,
        sets: [
          { kg: 12.5, reps: 6, rir: 0.5 },
          { kg: 10, reps: 6, rir: 2 },
          { kg: 10, reps: 5, rir: 3 },
        ],
      },
    ],
  },
];

/**
 * The imported history as the rows the backup holds: four custom exercises, one bodyweight entry
 * (80 kg on 2026-10-01) and ten finished sessions over nine weeks (one week holds three), with no session in the week of
 * 2026-10-26 (one zero week). Push sessions carry E2E Bench and E2E Leg Press, Pull sessions E2E Row
 * and E2E Pull-up. Specs derive every expectation from this object with the domain functions.
 */
export function statsFixture(): AllData {
  const built = FIXTURE_SEEDS.map((seed) =>
    buildSession({ ...seed, id: sessionIdOf(seed.date), startedAt: startOf(seed.date) }),
  );
  return {
    exercises: [BENCH, ROW, PULLUP, LEG_PRESS],
    templates: [],
    sessions: built.map((entry) => entry.session),
    sessionExercises: built.flatMap((entry) => entry.sessionExercises),
    sets: built.flatMap((entry) => entry.sets),
    settings: [{ key: BODYWEIGHT_SETTING_KEY, value: 8000 }],
  };
}

/** The backup JSON of `data` (default: the fixture), the shape Settings -> Import data reads. */
export function statsBackup(data: AllData = statsFixture()): string {
  return toBackupJson(
    buildBackup(data, {
      exportedAt: PHASE5_NOW.getTime(),
      appVersion: 'e2e',
      timezone: PHASE5_TIMEZONE,
    }),
  );
}

/** The number of finished sessions of `data` that hold at least one set of `exerciseId`. */
export function sessionsWithExercise(data: AllData, exerciseId: string): number {
  return new Set(
    data.sets.filter((entry) => entry.exerciseId === exerciseId).map((entry) => entry.sessionId),
  ).size;
}

/** A copy of `data` without the session of `date` (its exercise blocks and sets go with it). */
export function withoutSession(data: AllData, date: YMD): AllData {
  const id = sessionIdOf(date);
  return {
    ...data,
    sessions: data.sessions.filter((entry) => entry.id !== id),
    sessionExercises: data.sessionExercises.filter((entry) => entry.sessionId !== id),
    sets: data.sets.filter((entry) => entry.sessionId !== id),
  };
}

/** A copy of `data` with `change` applied to the set `${sessionId}-x{order}-s{index}`. */
export function withEditedSet(
  data: AllData,
  setId: string,
  change: (entry: SetEntry) => SetEntry,
): AllData {
  return { ...data, sets: data.sets.map((entry) => (entry.id === setId ? change(entry) : entry)) };
}

/**
 * A copy of `data` with one finished 'Push' session per entry of `seeds` on the device date, each
 * holding one working set of E2E Bench: what the live-workout UI wrote after the same sets.
 */
export function withLoggedSessions(data: AllData, seeds: SetSeed[]): AllData {
  const built = seeds.map((seed, index) =>
    buildSession({
      id: `e2e-live-${index + 1}`,
      label: 'Push',
      date: PHASE5_TODAY,
      startedAt: PHASE5_NOW.getTime() + index * MINUTE,
      blocks: [{ exercise: BENCH, sets: [seed] }],
    }),
  );
  return {
    ...data,
    sessions: [...data.sessions, ...built.map((entry) => entry.session)],
    sessionExercises: [
      ...data.sessionExercises,
      ...built.flatMap((entry) => entry.sessionExercises),
    ],
    sets: [...data.sets, ...built.flatMap((entry) => entry.sets)],
  };
}

/**
 * What `loadStatsInput` reads for `from` out of `data`: finished, really dated sessions on or after
 * `from` with their sets, and the first, latest and before-the-window finished dates over all rows.
 */
export function statsInput(data: AllData, from: YMD): StatsInput {
  const finished = data.sessions.filter(
    (entry) => entry.status === 'finished' && isValidYmd(entry.localDate),
  );
  const dates = finished.map((entry) => entry.localDate).sort();
  const inWindow = finished.filter((entry) => entry.localDate >= from);
  const wanted = new Set(inWindow.map((entry) => entry.id));
  return {
    from,
    sessions: inWindow,
    sets: data.sets.filter((entry) => wanted.has(entry.sessionId)),
    exercises: data.exercises,
    bodyweights: bodyweightEntries(
      readBodyweightCentikg(data.settings.find((row) => row.key === BODYWEIGHT_SETTING_KEY)?.value),
    ),
    firstFinishedDate: dates[0] ?? null,
    latestFinishedDate: dates[dates.length - 1] ?? null,
    lastFinishedBefore: dates.filter((date) => date < from).pop() ?? null,
  };
}

/** The StatsBase the Stats screen folds for `range` at the pinned device date. */
export function statsBaseOf(data: AllData, range: RangeId): StatsBase {
  const from = loadWindowStart(weekStart(PHASE5_TODAY), range);
  return prepareStats(statsInput(data, from), PHASE5_TODAY, range);
}

/**
 * Finish the open session through the Finish dialog. Finish lands on the just-finished recap of the
 * session (D-12); Done returns to Train, which this waits for.
 */
export async function finishSession(page: Page): Promise<void> {
  await page.getByRole('button', { name: sessionCopy.header.finish }).tap();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: sessionCopy.dialogs.finish.confirm }).tap();
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  await page.getByRole('button', { name: recapCopy.done, exact: true }).tap();
  await expect(page.getByRole('heading', { level: 1, name: shellCopy.train.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: sessionCopy.train.activeHeading })).toHaveCount(0);
}

/**
 * Elements under `root` (and `root` itself) whose content is wider than their box, or that stick
 * out of the viewport. A single line cut with an ellipsis is deliberate and is only checked against
 * the viewport. Visually hidden text (a 1 px box) is skipped, and so are SVG shapes.
 */
export async function overflowing(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const bad: string[] = [];
    const viewport = window.innerWidth;
    // Content inside a clipping box of 1px (the hidden data tables) is never painted and adds no
    // scrollable overflow to the ancestors, so its own geometry says nothing.
    const clipped = (node: Element): boolean => {
      for (let up = node.parentElement; up !== null && up !== element.parentElement; ) {
        const box = up.getBoundingClientRect();
        if (box.width < 2 && box.height < 2 && getComputedStyle(up).overflow !== 'visible') {
          return true;
        }
        up = up.parentElement;
      }
      return false;
    };
    for (const node of [element, ...Array.from(element.querySelectorAll('*'))]) {
      if (!(node instanceof HTMLElement)) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (clipped(node)) continue;
      const style = getComputedStyle(node);
      const describe = `${node.tagName.toLowerCase()} "${(node.textContent ?? '').trim().slice(0, 40)}"`;
      if (rect.left < -1 || rect.right > viewport + 1) {
        bad.push(`${describe} sticks out of the viewport (${rect.left}..${rect.right})`);
        continue;
      }
      if (style.textOverflow === 'ellipsis') continue;
      if (node.scrollWidth > node.clientWidth + 1) {
        bad.push(`${describe} scrollWidth ${node.scrollWidth} > clientWidth ${node.clientWidth}`);
      }
    }
    return bad;
  });
}

/** The width of the document's scrollable area, for the 360 px page-level backstop. */
export async function documentScrollWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

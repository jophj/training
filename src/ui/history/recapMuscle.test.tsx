// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import {
  db,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
} from '../../db/schema';
import { App } from '../App';
import { recapCopy } from '../copy/recap';
import { render } from '../test/render';

// The "Hard sets by muscle group" card of the recap (06-05, D-01 / D-02).

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn().mockResolvedValue(undefined),
}));

function exercise(id: string, name: string, primaryMuscle: string): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle,
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

const BENCH = exercise('test:bench', 'Test Bench', 'chest');
const ROW = exercise('test:row', 'Test Row', 'lats');

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 18, 5);

function pushSession(): Session {
  return {
    id: 'push-1',
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: START,
    endedAt: START + 20 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function card(ex: Exercise, order: number): SessionExercise {
  return {
    id: `push-1-${ex.id}`,
    sessionId: 'push-1',
    exerciseId: ex.id,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function setOf(
  id: string,
  index: number,
  ex: Exercise,
  rirHalves: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  return {
    id,
    sessionId: 'push-1',
    sessionExerciseId: `push-1-${ex.id}`,
    exerciseId: ex.id,
    index,
    kind,
    weightCentikg: 8000,
    reps: 8,
    rirHalves,
    loggedAt: START + (index + 1) * MINUTE,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.settings.clear(),
      ]);
    },
  );
}

/** Bench RIR 2 and RIR 1 (chest), Row RIR 4 (back). */
async function seedPush() {
  await db.sessions.put(pushSession());
  await db.sessionExercises.bulkPut([card(BENCH, 0), card(ROW, 1)]);
  await db.sets.bulkPut([
    setOf('b0', 0, BENCH, 4),
    setOf('b1', 1, BENCH, 2),
    setOf('r0', 0, ROW, 8),
  ]);
}

async function openRecap() {
  window.location.hash = '#/history/push-1';
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
}

describe('Recap muscle card (06-05)', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([BENCH, ROW]);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists this session hard sets by trained group between the summary and the exercises', async () => {
    await seedPush();
    await openRecap();

    const title = await screen.findByRole('heading', { name: recapCopy.muscle.title });
    const section = title.closest('section');
    expect(section?.textContent).toContain('RIR ≤ 3');
    const chest = screen.getByRole('group', { name: 'Chest: 2 hard sets' });
    const back = screen.getByRole('group', { name: 'Back: 0 hard sets' });
    expect(chest.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const summary = screen.getByRole('group', { name: /^Volume/ });
    const exercises = screen.getByRole('heading', { name: recapCopy.exercises.heading });
    expect(summary.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      title.compareDocumentPosition(exercises) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('follows the hard-set threshold changed while the recap is open', async () => {
    await seedPush();
    await openRecap();
    expect(await screen.findByRole('group', { name: 'Back: 0 hard sets' })).toBeTruthy();

    await db.settings.put({ key: 'hardSetMaxRirHalves', value: 8 });

    expect(await screen.findByRole('group', { name: 'Back: 1 hard set' })).toBeTruthy();
    const title = screen.getByRole('heading', { name: recapCopy.muscle.title });
    expect(title.closest('section')?.textContent).toContain('RIR ≤ 4');
  });

  it('omits the card for a session with only warm-up sets', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.put(card(BENCH, 0));
    await db.sets.put(setOf('w0', 0, BENCH, 6, 'warmup'));
    await openRecap();

    expect(await screen.findByRole('heading', { name: recapCopy.exercises.heading })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: recapCopy.muscle.title })).toBeNull();
  });

  it('scales the bars to the largest value of the session', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.bulkPut([card(BENCH, 0), card(ROW, 1)]);
    await db.sets.bulkPut([
      ...[0, 1, 2, 3].map((i) => setOf(`b${i}`, i, BENCH, 2)),
      ...[0, 1].map((i) => setOf(`r${i}`, i, ROW, 2)),
    ]);
    await openRecap();

    expect(fillWidth(await screen.findByRole('group', { name: 'Chest: 4 hard sets' }))).toBe(
      '100%',
    );
    expect(fillWidth(screen.getByRole('group', { name: 'Back: 2 hard sets' }))).toBe('50%');
  });

  it('draws empty tracks when no trained group has a hard set', async () => {
    await db.sessions.put(pushSession());
    await db.sessionExercises.bulkPut([card(BENCH, 0), card(ROW, 1)]);
    await db.sets.bulkPut([setOf('b0', 0, BENCH, 10), setOf('r0', 0, ROW, 10)]);
    await openRecap();

    expect(fillWidth(await screen.findByRole('group', { name: 'Chest: 0 hard sets' }))).toBe('0%');
    expect(fillWidth(screen.getByRole('group', { name: 'Back: 0 hard sets' }))).toBe('0%');
  });

  it('has no button, segment control or delta inside the card', async () => {
    await seedPush();
    await openRecap();

    const title = await screen.findByRole('heading', { name: recapCopy.muscle.title });
    const section = title.closest('section') as HTMLElement;
    expect(within(section).queryAllByRole('button')).toHaveLength(0);
    expect(within(section).queryAllByRole('radio')).toHaveLength(0);
  });
});

function fillWidth(row: HTMLElement): string {
  const fill = row.querySelector('[aria-hidden="true"] > div') as HTMLElement | null;
  return fill?.style.width ?? '';
}

// @vitest-environment happy-dom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';
import { resetResumeGateForTests } from './ResumeGate';

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

const PRESS: Exercise = {
  id: 'test:press',
  name: 'Test Press',
  nameKey: 'test press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
      ]);
    },
  );
}

function setRow(id: string, index: number, loggedAt: number): SetEntry {
  return {
    id,
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

/**
 * An active session "Push" started `startedAgo` ms ago with one card and a set logged at each of
 * `setsAgo` (ms before now), so the tests state their times relative to the clock.
 */
async function seedActiveSession(startedAgo: number, setsAgo: readonly number[]) {
  const now = Date.now();
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: now - startedAgo,
    endedAt: null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  await db.sets.bulkPut(setsAgo.map((ago, index) => setRow(`set${index}`, index, now - ago)));
}

beforeEach(async () => {
  requestBackup.mockClear();
  resetResumeGateForTests();
  window.location.hash = '#/';
  await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  await db.exercises.put(PRESS);
});

afterEach(async () => {
  cleanup();
  window.location.hash = '#/';
  await clearTables();
});

describe('Resume on open (SESS-10)', () => {
  it('routes an active session last used 2 h ago to /session and shows its sets', async () => {
    await seedActiveSession(3 * HOUR, [2 * HOUR + 10 * MINUTE, 2 * HOUR]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
    expect(screen.getByText(sessionCopy.header.meta(180, 2))).toBeTruthy();
    expect(screen.getByText(PRESS.name)).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('does not redirect again when the user goes back to Train in the same load', async () => {
    await seedActiveSession(3 * HOUR, [2 * HOUR]);
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe('#/session'));

    window.location.hash = '#/';
    await screen.findByRole('heading', { name: 'Train', level: 1 });
    // Give a second redirect every chance to happen.
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(window.location.hash).toBe('#/');
    expect(screen.queryByRole('heading', { name: 'Push', level: 1 })).toBeNull();
    expect((await db.sessions.get('live'))?.status).toBe('active');
  });

  it('stays where it is when the app is already on /session', async () => {
    window.location.hash = '#/session';
    await seedActiveSession(HOUR, [30 * MINUTE]);
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/session');
  });

  it('does not redirect and shows no dialog when there is no active session', async () => {
    render(<App />);

    await screen.findByRole('heading', { name: 'Train', level: 1 });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(window.location.hash).toBe('#/');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

// @vitest-environment happy-dom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { updateSet } from '../../app/commands/historyEdit';
import { bootDatabase } from '../../db/boot';
import {
  db,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
} from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';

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
const START = new Date(2026, 11, 1, 18, 0).getTime();

function pull(patch: Partial<Session> = {}): Session {
  return {
    id: 'pull-1',
    label: 'Pull',
    labelKey: 'pull',
    status: 'finished',
    startedAt: START,
    endedAt: START + 58 * MINUTE,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function card(sessionId: string): SessionExercise {
  return {
    id: `${sessionId}-card`,
    sessionId,
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function setRow(sessionId: string, id: string, patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}-card`,
    exerciseId: PRESS.id,
    index: 0,
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: START + MINUTE,
    ...patch,
  };
}

/** 16 sets of 60 kg x 8 and one of 55 kg x 8 (8,120 kg), plus two warm-ups that do not count. */
async function seedPull(sessionId = 'pull-1') {
  const rows: SetEntry[] = [];
  for (let index = 0; index < 16; index += 1) {
    rows.push(setRow(sessionId, `${sessionId}-w${index}`, { index }));
  }
  rows.push(setRow(sessionId, `${sessionId}-w16`, { index: 16, weightCentikg: 5500 }));
  rows.push(
    setRow(sessionId, `${sessionId}-u0`, {
      index: 17,
      weightCentikg: 2000,
      reps: 10,
      kind: 'warmup',
    }),
    setRow(sessionId, `${sessionId}-u1`, {
      index: 18,
      weightCentikg: 2000,
      reps: 10,
      kind: 'warmup',
    }),
  );
  await db.sets.bulkPut(rows);
}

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

describe('Last-session card on Train (SESS-04)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
  });

  afterEach(async () => {
    vi.useRealTimers();
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('summarizes the newest finished session with volume, working sets and minutes', async () => {
    await db.sessions.put(pull());
    await db.sessionExercises.put(card('pull-1'));
    await seedPull();

    render(<App />);

    const link = await screen.findByRole('link', { name: 'Open last session, Pull, Tue 1 Dec' });
    expect(link.getAttribute('href')).toMatch(/#\/history\/pull-1$/);
    expect(link.textContent).toContain('Last session · Tue 1 Dec · Pull');
    expect(screen.getByRole('group', { name: 'Volume 8,120 kg' }).textContent).toBe(
      '8,120kg volume',
    );
    expect(screen.getByRole('group', { name: '17 sets' }).textContent).toBe('17sets');
    expect(screen.getByRole('group', { name: 'Duration 58 min' }).textContent).toBe('58min');
  });

  it('shows the new volume after a history edit without a reload', async () => {
    await db.sessions.put(pull());
    await db.sessionExercises.put(card('pull-1'));
    await seedPull();
    render(<App />);
    await screen.findByRole('group', { name: 'Volume 8,120 kg' });

    // The 55 kg x 8 set becomes 65 kg x 8: +10 kg x 8 reps = 80 kg more volume.
    const outcome = await updateSet(db, 'pull-1-w16', { weightCentikg: 6500 });

    expect(outcome).toEqual({ kind: 'updated' });
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Volume 8,200 kg' })).toBeTruthy(),
    );
    expect(screen.queryByRole('group', { name: 'Volume 8,120 kg' })).toBeNull();
  });

  it('renders no card when only an active session exists', async () => {
    await db.sessions.put(pull({ id: 'live', status: 'active', endedAt: null }));
    await db.sessionExercises.put(card('live'));
    await seedPull('live');

    render(<App />);

    await screen.findByText(sessionCopy.train.resume);
    expect(screen.queryByRole('link', { name: /^Open last session/ })).toBeNull();
    expect(screen.queryByRole('group', { name: /^Volume/ })).toBeNull();
  });
});

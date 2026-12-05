// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import {
  db,
  type Exercise,
  type Session,
  type SessionExercise,
  type SetEntry,
} from '../../db/schema';
import { App } from '../App';
import { historyCopy } from '../copy/history';
import { exerciseHistoryPath } from '../stats/routes';
import { render } from '../test/render';

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'E Bench',
  nameKey: 'e bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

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
  };
}

function card(exercise: Exercise, order: number): SessionExercise {
  return {
    id: `push-1-${exercise.id}`,
    sessionId: 'push-1',
    exerciseId: exercise.id,
    order,
    slotId: null,
    swappedFromExerciseId: null,
  };
}

function entry(exercise: Exercise, index: number, reps: number, loggedAt: number): SetEntry {
  return {
    id: `push-1-${exercise.id}-s${index}`,
    sessionId: 'push-1',
    sessionExerciseId: `push-1-${exercise.id}`,
    exerciseId: exercise.id,
    index,
    kind: 'normal',
    loggedAt,
    weightCentikg: 8000,
    reps,
    rirHalves: 2,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates, db.bodyweights],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
        db.bodyweights.clear(),
      ]);
    },
  );
}

/** Push with 'E Bench' only: 12-rep sets, so no set is e1RM-eligible. */
async function seedBenchOnly() {
  await db.exercises.put(BENCH);
  await db.sessions.put(pushSession());
  await db.sessionExercises.put(card(BENCH, 0));
  await db.sets.bulkPut([
    entry(BENCH, 0, 12, START + 5 * MINUTE),
    entry(BENCH, 1, 12, START + 10 * MINUTE),
  ]);
}

describe('Exercise history entry from the History detail (HIST-03)', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists Exercise history first in the card menu and opens the exercise page', async () => {
    await seedBenchOnly();
    window.location.hash = '#/history/push-1';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: historyCopy.detail.cardMenu }));
    const items = await screen.findAllByRole('menuitem');
    expect(items[0]?.textContent).toBe(historyCopy.menu.exerciseHistory);
    expect(items[1]?.textContent).toBe(historyCopy.detail.addSet);

    fireEvent.click(items[0] as HTMLElement);

    await waitFor(() => expect(window.location.hash).toBe(`#${exerciseHistoryPath(BENCH.id)}`));
    expect(window.location.hash).toBe(`#/exercises/${encodeURIComponent(BENCH.id)}`);
    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
  });
});

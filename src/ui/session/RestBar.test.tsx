// @vitest-environment happy-dom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRestService } from '../../app/rest/restService';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { restCopy } from '../copy/rest';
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

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.delete('restTimer'),
        db.settings.clear(),
      ]);
    },
  );
}

async function seedSessionWithOneSet(loggedAt: number): Promise<SetEntry> {
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: loggedAt - 600_000,
    endedAt: null,
    localDate: '2026-12-01',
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
  const set: SetEntry = {
    id: 'set0',
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index: 0,
    kind: 'normal',
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    loggedAt,
  };
  await db.sets.put(set);
  return set;
}

describe('Rest bar (LOG-05)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the rest countdown from the configured rest time after a set is logged', async () => {
    // Only Date is frozen, so the countdown cannot lose a second to a slow test run.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 4, 18, 42));
    const set = await seedSessionWithOneSet(Date.now());
    await appRestService.start(set);
    render(<App />);

    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('2:00');
    expect(within(region).getByText(restCopy.label)).toBeTruthy();
  });

  it('renders no rest bar when no rest was started', async () => {
    await seedSessionWithOneSet(Date.now());
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });
});

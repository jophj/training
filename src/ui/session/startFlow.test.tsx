// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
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

async function openStartSheet() {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.train.improviseName }));
  return screen.findByRole('textbox', { name: sessionCopy.start.exerciseField });
}

describe('Improvise start flow (SESS-01)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('writes one active session and opens the live screen on the picked exercise', async () => {
    render(<App />);
    const search = await openStartSheet();

    fireEvent.change(screen.getByLabelText(sessionCopy.start.labelField), {
      target: { value: 'Push' },
    });
    fireEvent.change(search, { target: { value: 'test pr' } });
    fireEvent.click(await screen.findByRole('button', { name: /Test Press/ }));

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    const sessions = await db.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ label: 'Push', labelKey: 'push', status: 'active' });
    const cards = await db.sessionExercises.toArray();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ exerciseId: PRESS.id, order: 0 });
    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Push', level: 1 })).toBeTruthy();
  });

  it('writes nothing when the sheet is closed without picking an exercise', async () => {
    render(<App />);
    await openStartSheet();

    fireEvent.change(screen.getByLabelText(sessionCopy.start.labelField), {
      target: { value: 'Push' },
    });
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.start.close }));

    await waitFor(() => expect(screen.queryByLabelText(sessionCopy.start.labelField)).toBeNull());
    expect(await db.sessions.count()).toBe(0);
    expect(await db.sessionExercises.count()).toBe(0);
    expect(window.location.hash).toBe('#/');
  });
});

function finishedSession(id: string, label: string, startedAt: number): Session {
  return {
    id,
    label,
    labelKey: label.toLowerCase(),
    status: 'finished',
    startedAt,
    endedAt: startedAt + 1000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
}

describe('Start sheet recent labels (SESS-02)', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('hides the Recent labels section when there are no sessions', async () => {
    render(<App />);
    await openStartSheet();

    expect(screen.queryByText(sessionCopy.start.recentLabels)).toBeNull();
  });

  it('lists one chip per label newest first and fills the field on a tap', async () => {
    await db.sessions.bulkPut([
      finishedSession('s1', 'Legs', 1000),
      finishedSession('s2', 'Push', 2000),
      finishedSession('s3', 'Pull', 3000),
    ]);
    render(<App />);
    await openStartSheet();

    expect(await screen.findByText(sessionCopy.start.recentLabels)).toBeTruthy();
    const chips = await screen.findAllByRole('button', { pressed: false });
    expect(chips.map((chip) => chip.textContent)).toEqual(['Pull', 'Push', 'Legs']);

    fireEvent.click(chips[1] as HTMLElement);
    const field = screen.getByLabelText(sessionCopy.start.labelField) as HTMLInputElement;
    expect(field.value).toBe('Push');
    expect(screen.getByRole('button', { name: 'Push' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('asks for a label, focuses the field and writes nothing when none is entered', async () => {
    render(<App />);
    const search = await openStartSheet();

    fireEvent.change(search, { target: { value: 'test pr' } });
    fireEvent.click(await screen.findByRole('button', { name: /Test Press/ }));

    expect(await screen.findByText(sessionCopy.start.labelRequired)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText(sessionCopy.start.labelField));
    expect(await db.sessions.count()).toBe(0);
  });
});

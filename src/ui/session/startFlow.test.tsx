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

const ROW: Exercise = {
  ...PRESS,
  id: 'test:row',
  name: 'Test Row',
  nameKey: 'test row',
  primaryMuscle: 'lats',
};

async function seedActiveSession(exerciseIds: readonly string[]) {
  const session: Session = {
    ...finishedSession('live', 'Pull', Date.now()),
    status: 'active',
    endedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.bulkPut(
    exerciseIds.map((exerciseId, order) => ({
      id: `se${order}`,
      sessionId: 'live',
      exerciseId,
      order,
      slotId: null,
      swappedFromExerciseId: null,
    })),
  );
}

/** The collapsed exercise cards: the header's Session menu button is also aria-expanded=false. */
function collapsedCards(): HTMLElement[] {
  return screen
    .getAllByRole('button', { expanded: false })
    .filter((button) => button.getAttribute('aria-haspopup') === null);
}

describe('Live screen layout (D-04, PLAT-03)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.bulkPut([PRESS, ROW]);
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows one expanded card and collapses it when another is tapped', async () => {
    await seedActiveSession([PRESS.id, ROW.id]);
    render(<App />);

    // Neither card has a set yet, so the highest order opens.
    expect(await screen.findByRole('heading', { name: 'Test Row' })).toBeTruthy();
    const collapsed = collapsedCards();
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]?.textContent).toContain('Test Press');
    expect(screen.queryByRole('heading', { name: 'Test Press' })).toBeNull();

    fireEvent.click(collapsed[0] as HTMLElement);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Test Row' })).toBeNull();
    const nowCollapsed = collapsedCards();
    expect(nowCollapsed).toHaveLength(1);
    expect(nowCollapsed[0]?.textContent).toContain('Test Row');
  });

  it('has no bottom navigation and no back control', async () => {
    await seedActiveSession([PRESS.id]);
    render(<App />);

    await screen.findByRole('heading', { name: 'Test Press' });
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('returns to Train when there is no active session', async () => {
    render(<App />);

    await waitFor(() => expect(['#/', '']).toContain(window.location.hash));
    expect(
      await screen.findByRole('button', { name: sessionCopy.train.improviseName }),
    ).toBeTruthy();
  });

  it('shows a neutral name for an exercise id without a row', async () => {
    await seedActiveSession(['gone']);
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: sessionCopy.card.unknownExercise }),
    ).toBeTruthy();
  });
});

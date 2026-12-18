// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { App } from '../App';
import { historyCopy } from '../copy/history';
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

  it('one tap starts an unlabeled, empty session and opens the live screen', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.train.improviseName }));

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    const sessions = await db.sessions.toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ label: '', labelKey: '', status: 'active' });
    expect(await db.sessionExercises.count()).toBe(0);
    expect(
      await screen.findByRole('heading', { name: sessionCopy.untitled, level: 1 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: sessionCopy.card.add })).toBeTruthy();
  });

  it('adds an exercise from the live screen', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.train.improviseName }));
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.add }));

    fireEvent.change(
      await screen.findByRole('textbox', { name: sessionCopy.start.exerciseField }),
      {
        target: { value: 'test pr' },
      },
    );
    fireEvent.click(await screen.findByRole('button', { name: /^Test Press/ }));

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(await db.sessionExercises.count()).toBe(1);
  });

  it('writes one session for two clicks in a row', async () => {
    render(<App />);
    const button = await screen.findByRole('button', { name: sessionCopy.train.improviseName });

    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(window.location.hash).toBe('#/session'));
    expect(await db.sessions.count()).toBe(1);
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
    durationSeconds: null,
  };
}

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

    // Neither card has a set yet, so the lowest order opens.
    expect(
      await screen.findByRole('heading', { name: 'Test Press' }, { timeout: 5000 }),
    ).toBeTruthy();
    const collapsed = collapsedCards();
    expect(collapsed).toHaveLength(1);
    expect(collapsed[0]?.textContent).toContain('Test Row');
    expect(screen.queryByRole('heading', { name: 'Test Row' })).toBeNull();

    fireEvent.click(collapsed[0] as HTMLElement);

    expect(
      await screen.findByRole('heading', { name: 'Test Row' }, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Test Press' })).toBeNull();
    const nowCollapsed = collapsedCards();
    expect(nowCollapsed).toHaveLength(1);
    expect(nowCollapsed[0]?.textContent).toContain('Test Press');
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

async function seedLive(label: string) {
  await db.sessions.put({
    ...finishedSession('live', label, Date.now()),
    labelKey: label.toLowerCase(),
    status: 'active',
    endedAt: null,
  });
}

async function openLabelSheet(menuItemName: string) {
  fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
  fireEvent.click(await screen.findByRole('menuitem', { name: menuItemName }));
  return (await screen.findByLabelText(sessionCopy.start.labelField)) as HTMLInputElement;
}

describe('Session label (SESS-02)', () => {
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

  it('offers Add label for an unlabeled session', async () => {
    await seedLive('');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));

    expect(await screen.findByRole('menuitem', { name: sessionCopy.header.addLabel })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: sessionCopy.header.changeLabel })).toBeNull();
  });

  it('offers Change label for a labelled session', async () => {
    await seedLive('Pull');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));

    expect(
      await screen.findByRole('menuitem', { name: sessionCopy.header.changeLabel }),
    ).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: sessionCopy.header.addLabel })).toBeNull();
  });

  it('lists recent labels newest first without unlabeled sessions and fills the field on a tap', async () => {
    await db.sessions.bulkPut([
      finishedSession('s1', 'Legs', 1000),
      finishedSession('s2', 'Push', 2000),
      finishedSession('s3', '', 2500),
      finishedSession('s4', 'Pull', 3000),
    ]);
    await seedLive('');
    render(<App />);
    await openLabelSheet(sessionCopy.header.addLabel);

    expect(await screen.findByText(sessionCopy.start.recentLabels)).toBeTruthy();
    const chips = await screen.findAllByRole('button', { pressed: false });
    expect(chips.map((chip) => chip.textContent)).toEqual(['Pull', 'Push', 'Legs']);

    fireEvent.click(chips[1] as HTMLElement);
    const field = screen.getByLabelText(sessionCopy.start.labelField) as HTMLInputElement;
    expect(field.value).toBe('Push');
    expect(screen.getByRole('button', { name: 'Push' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('writes the label on Save label and the heading follows', async () => {
    await seedLive('');
    render(<App />);
    const field = await openLabelSheet(sessionCopy.header.addLabel);

    fireEvent.change(field, { target: { value: 'Arms' } });
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.label.save }));

    expect(await screen.findByRole('heading', { name: 'Arms', level: 1 })).toBeTruthy();
    expect(await db.sessions.get('live')).toMatchObject({ label: 'Arms', labelKey: 'arms' });
  });

  it('clears the label when the field is emptied and saved', async () => {
    await seedLive('Pull');
    render(<App />);
    const field = await openLabelSheet(sessionCopy.header.changeLabel);

    fireEvent.change(field, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: sessionCopy.label.save }));

    expect(
      await screen.findByRole('heading', { name: sessionCopy.untitled, level: 1 }),
    ).toBeTruthy();
    expect(await db.sessions.get('live')).toMatchObject({ label: '', labelKey: '' });
  });

  it('writes nothing on Close', async () => {
    await seedLive('');
    render(<App />);
    const field = await openLabelSheet(sessionCopy.header.addLabel);

    fireEvent.change(field, { target: { value: 'Arms' } });
    fireEvent.click(screen.getByRole('button', { name: historyCopy.editSet.close }));

    await waitFor(() => expect(screen.queryByLabelText(sessionCopy.start.labelField)).toBeNull());
    expect(await db.sessions.get('live')).toMatchObject({ label: '', labelKey: '' });
  });
});

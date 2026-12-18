// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bundledExerciseId, seedBundledExercises } from '../../app/commands/seedExercises';
import { startSession } from '../../app/commands/startSession';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { App } from '../App';
import { exercisesCopy } from '../copy/exercises';
import { sessionCopy } from '../copy/session';
import { render } from '../test/render';
import { ExerciseSearch } from './ExerciseSearch';

const BENCH = bundledExerciseId('Barbell_Bench_Press_-_Medium_Grip');
const DAY_MS = 86_400_000;

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.clear(),
      ]);
    },
  );
}

function finishedSession(id: string, startedAt: number): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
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

function setEntry(overrides: Partial<SetEntry> & Pick<SetEntry, 'id' | 'exerciseId'>): SetEntry {
  return {
    sessionId: 's1',
    sessionExerciseId: 'c1',
    index: 0,
    weightCentikg: 8250,
    reps: 7,
    rirHalves: 1,
    kind: 'normal',
    loggedAt: Date.now() - 3 * DAY_MS,
    ...overrides,
  };
}

/** One finished session three days ago holding a top set of 82.5 x 7 on the bench. */
async function seedHistory() {
  await db.sessions.put(finishedSession('s1', Date.now() - 3 * DAY_MS));
  await db.sets.put(setEntry({ id: 'set1', exerciseId: BENCH }));
}

function field() {
  return screen.findByRole('textbox', { name: sessionCopy.start.exerciseField });
}

describe('ExerciseSearch ranked results (EXER-02, SESS-01)', () => {
  beforeEach(async () => {
    await clearTables();
    await seedBundledExercises(db);
  });

  afterEach(async () => {
    cleanup();
    await clearTables();
  });

  it('shows the done-before exercise with its top set and a relative day, others under the database', async () => {
    await seedHistory();
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'bench' } });

    const doneHeading = await screen.findByRole('heading', {
      name: exercisesCopy.search.doneBefore,
    });
    const databaseHeading = screen.getByRole('heading', { name: exercisesCopy.search.database });
    expect(
      doneHeading.compareDocumentPosition(databaseHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const buttons = screen.getAllByRole('button').filter((b) => /Bench/.test(b.textContent ?? ''));
    const first = buttons[0] as HTMLElement;
    expect(first.textContent).toContain('Barbell Bench Press');
    expect(first.textContent).toContain(exercisesCopy.search.topSet('82.5', 7));
    expect(first.textContent).toContain('3 days ago');
    expect(
      doneHeading.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      first.compareDocumentPosition(databaseHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Other bench variants follow under the database heading, without a top set.
    expect(buttons.length).toBeGreaterThan(1);
    expect(buttons[1]?.textContent).not.toContain('days ago');
  });

  it('highlights the matched part of a name in the accent colour', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'bench' } });

    const row = await screen.findByRole('button', { name: /^Barbell Bench Press/ });
    const marked = within(row).getAllByText('Bench');
    expect(marked.length).toBeGreaterThan(0);
    expect(marked[0]?.tagName).toBe('SPAN');
  });

  it('selects an exercise with a tap on its row', async () => {
    await seedHistory();
    const onSelect = vi.fn();
    render(<ExerciseSearch onSelect={onSelect} />);

    fireEvent.change(await field(), { target: { value: 'bench' } });
    fireEvent.click(await screen.findByRole('button', { name: /^Barbell Bench Press/ }));

    expect(onSelect).toHaveBeenCalledWith(BENCH);
  });

  it('shows only Done before for an empty query', async () => {
    await seedHistory();
    render(<ExerciseSearch onSelect={() => {}} />);

    expect(
      await screen.findByRole('heading', { name: exercisesCopy.search.doneBefore }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Barbell Bench Press/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: exercisesCopy.search.database })).toBeNull();
    expect(screen.queryByText(exercisesCopy.search.typeName)).toBeNull();
  });

  it('asks for a name when the query is empty and there is no history', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    expect(await screen.findByText(exercisesCopy.search.typeName)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: exercisesCopy.search.doneBefore })).toBeNull();
  });

  it('says nothing matches for a query without results', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'zzzz' } });

    expect(await screen.findByText(exercisesCopy.search.noMatch('zzzz'))).toBeTruthy();
    expect(screen.queryByRole('heading', { name: exercisesCopy.search.database })).toBeNull();
  });

  it('says the database is not loaded when the bundled rows are missing', async () => {
    await db.exercises.where('source').equals('bundled').delete();
    render(<ExerciseSearch onSelect={() => {}} />);

    expect(await screen.findByText(exercisesCopy.search.catalogMissing)).toBeTruthy();
  });

  it('never lists an archived exercise', async () => {
    await db.exercises.update(BENCH, { archivedAt: Date.now() });
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'barbell bench press' } });

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: exercisesCopy.search.database })).toBeTruthy(),
    );
    expect(screen.queryByRole('button', { name: /^Barbell Bench Press\b/ })).toBeNull();
  });

  it('tags an exercise already in the session', async () => {
    render(<ExerciseSearch onSelect={() => {}} sessionExerciseIds={[BENCH]} />);

    fireEvent.change(await field(), { target: { value: 'barbell bench press' } });

    const row = await screen.findByRole('button', { name: /^Barbell Bench Press/ });
    expect(row.textContent).toContain(exercisesCopy.search.inSession);
  });
});

describe('ExerciseSearch with a custom exercise', () => {
  const CUSTOM: Exercise = {
    id: 'custom:one',
    name: 'Landmine Press',
    nameKey: 'landmine press',
    equipment: 'barbell',
    primaryMuscle: 'shoulders',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };

  beforeEach(async () => {
    await clearTables();
  });

  afterEach(async () => {
    cleanup();
    await clearTables();
  });

  it('still finds custom exercises when the catalogue is missing', async () => {
    await db.exercises.put(CUSTOM);
    const onSelect = vi.fn();
    render(<ExerciseSearch onSelect={onSelect} />);

    fireEvent.change(await field(), { target: { value: 'landmine' } });
    fireEvent.click(await screen.findByRole('button', { name: /^Landmine Press/ }));

    expect(screen.getByText(exercisesCopy.search.catalogMissing)).toBeTruthy();
    expect(onSelect).toHaveBeenCalledWith('custom:one');
  });

  it('edits a custom exercise in Done before without selecting it or changing its sets', async () => {
    await db.exercises.put(CUSTOM);
    const logged = setEntry({ id: 'custom-set', exerciseId: CUSTOM.id });
    await db.sessions.put(finishedSession(logged.sessionId, logged.loggedAt));
    await db.sets.put(logged);
    const onSelect = vi.fn();
    render(<ExerciseSearch onSelect={onSelect} />);

    fireEvent.click(
      await screen.findByRole('button', { name: exercisesCopy.edit.label(CUSTOM.name) }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: exercisesCopy.edit.title }));
    const name = dialog.getByLabelText(exercisesCopy.create.name);
    const equipment = dialog.getByLabelText(exercisesCopy.create.equipment);
    const muscle = dialog.getByLabelText(exercisesCopy.create.muscle);
    expect((name as HTMLInputElement).value).toBe(CUSTOM.name);
    expect((equipment as HTMLSelectElement).value).toBe(CUSTOM.equipment);
    expect((muscle as HTMLSelectElement).value).toBe(CUSTOM.primaryMuscle);

    fireEvent.change(name, { target: { value: '  Cable   Row  ' } });
    fireEvent.change(equipment, { target: { value: 'cable' } });
    fireEvent.change(muscle, { target: { value: 'lats' } });
    act(() => dialog.getByRole('radio', { name: exercisesCopy.create.bodyweight }).click());
    await dialog.findByText(exercisesCopy.create.bodyweightHelper);
    fireEvent.click(dialog.getByRole('button', { name: exercisesCopy.edit.submit }));

    const result = await screen.findByRole('button', { name: /^Cable Row.*Cable.*Lats/ });
    expect(onSelect).not.toHaveBeenCalled();
    expect(await db.exercises.get(CUSTOM.id)).toEqual({
      ...CUSTOM,
      name: 'Cable Row',
      nameKey: 'cable row',
      equipment: 'cable',
      primaryMuscle: 'lats',
      loadType: 'bodyweight',
    });
    expect(await db.sets.get(logged.id)).toEqual(logged);
    expect(await db.exercises.count()).toBe(1);

    fireEvent.click(result);
    expect(onSelect).toHaveBeenCalledWith(CUSTOM.id);
  });

  it('keeps the editor open for duplicate names and discards changes on back', async () => {
    await seedBundledExercises(db);
    await db.exercises.put(CUSTOM);
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'barbell bench press' } });
    await screen.findByRole('button', { name: /^Barbell Bench Press/ });
    expect(screen.queryByRole('button', { name: /^Edit / })).toBeNull();

    fireEvent.change(await field(), { target: { value: 'landmine' } });
    const edit = exercisesCopy.edit.label(CUSTOM.name);
    fireEvent.click(await screen.findByRole('button', { name: edit }));
    const dialog = within(await screen.findByRole('dialog', { name: exercisesCopy.edit.title }));
    fireEvent.change(dialog.getByLabelText(exercisesCopy.create.name), {
      target: { value: '  BARBELL bench PRESS  ' },
    });
    fireEvent.click(dialog.getByRole('button', { name: exercisesCopy.edit.submit }));
    expect(await dialog.findByText(exercisesCopy.create.duplicate)).toBeTruthy();

    fireEvent.click(dialog.getByRole('button', { name: exercisesCopy.create.back }));
    await screen.findByRole('button', { name: edit });
    expect(await db.exercises.get(CUSTOM.id)).toEqual(CUSTOM);
  });
});

describe('ExerciseSearch Create row (EXER-03)', () => {
  beforeEach(async () => {
    await clearTables();
    await seedBundledExercises(db);
  });

  afterEach(async () => {
    cleanup();
    await clearTables();
  });

  async function openCreate(query: string) {
    fireEvent.change(await field(), { target: { value: query } });
    fireEvent.click(
      await screen.findByRole('button', { name: exercisesCopy.search.create(query) }),
    );
    return (await screen.findByLabelText(exercisesCopy.create.name)) as HTMLInputElement;
  }

  it('creates a custom exercise from the Create row and selects it', async () => {
    const onSelect = vi.fn();
    render(<ExerciseSearch onSelect={onSelect} />);

    const name = await openCreate('landmine press');
    expect(name.value).toBe('landmine press');
    fireEvent.click(screen.getByRole('button', { name: exercisesCopy.create.submit }));

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    const rows = await db.exercises.where('source').equals('custom').toArray();
    expect(rows).toHaveLength(1);
    expect(onSelect).toHaveBeenCalledWith(rows[0]?.id);
    await waitFor(() => expect(screen.queryByLabelText(exercisesCopy.create.name)).toBeNull());
  });

  it('offers Create under the no-match line when nothing matches', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'zzzz' } });

    expect(await screen.findByText(exercisesCopy.search.noMatch('zzzz'))).toBeTruthy();
    expect(screen.getByRole('button', { name: exercisesCopy.search.create('zzzz') })).toBeTruthy();
  });

  it('does not offer Create for a name that already exists', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    fireEvent.change(await field(), { target: { value: 'barbell bench press' } });

    await screen.findByRole('button', { name: /^Barbell Bench Press/ });
    expect(screen.queryByRole('button', { name: /^Create/ })).toBeNull();
  });

  it('shows the duplicate error when the typed name is taken', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    const name = await openCreate('landmine press');
    fireEvent.change(name, { target: { value: 'Barbell Bench Press' } });
    fireEvent.click(screen.getByRole('button', { name: exercisesCopy.create.submit }));

    expect(await screen.findByText(exercisesCopy.create.duplicate)).toBeTruthy();
    expect(await db.exercises.where('source').equals('custom').count()).toBe(0);
  });

  it('asks for a name when the field is emptied', async () => {
    render(<ExerciseSearch onSelect={() => {}} />);

    const name = await openCreate('landmine press');
    fireEvent.change(name, { target: { value: '  ' } });
    fireEvent.click(screen.getByRole('button', { name: exercisesCopy.create.submit }));

    expect(await screen.findByText(exercisesCopy.create.nameRequired)).toBeTruthy();
  });

  it('adds the new exercise to a live session from Add exercise', async () => {
    await bootDatabase(db);
    await startSession(db);
    window.location.hash = '#/session';
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.add }));
    const name = await openCreate('landmine press');
    expect(name.value).toBe('landmine press');
    fireEvent.click(screen.getByRole('button', { name: exercisesCopy.create.submit }));

    await waitFor(async () => expect(await db.sessionExercises.count()).toBe(1));
    const custom = await db.exercises.where('source').equals('custom').toArray();
    expect(custom).toHaveLength(1);
    const cards = await db.sessionExercises.toArray();
    expect(cards[0]?.exerciseId).toBe(custom[0]?.id);
    window.location.hash = '#/';
  });
});

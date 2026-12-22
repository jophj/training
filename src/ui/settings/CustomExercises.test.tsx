// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise } from '../../db/schema';
import { normalizeKey } from '../../domain/keys';
import { App } from '../App';
import { exercisesCopy } from '../copy/exercises';
import { settingsCopy } from '../copy/settings';
import { render } from '../test/render';

// Only the pending and rejecting cases replace the loader; every other case reads the real one.
const loader = vi.hoisted(() => ({ override: null as null | (() => Promise<unknown>) }));
vi.mock('../../db/exerciseRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../db/exerciseRepo')>();
  return {
    ...actual,
    loadCustomExercises: (...args: Parameters<typeof actual.loadCustomExercises>) =>
      loader.override ? loader.override() : actual.loadCustomExercises(...args),
  };
});

const copy = exercisesCopy.list;

function exercise(id: string, name: string, patch: Partial<Exercise> = {}): Exercise {
  return {
    id,
    name,
    nameKey: normalizeKey(name),
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
    ...patch,
  };
}

const ZERCHER = exercise('test:zercher', 'Zercher Squat', { primaryMuscle: 'quadriceps' });
const ROW = exercise('test:row', 'Cable Row', { equipment: 'cable', primaryMuscle: 'lats' });
const ARCHIVED = exercise('test:archived', 'Archived Curl', { archivedAt: 1000 });
const BUNDLED = exercise('bundled:bench', 'Barbell Bench Press', {
  source: 'bundled',
  sourceId: 'bench',
});

function open(path: string) {
  window.location.hash = `#${path}`;
  render(<App />);
}

/** The row buttons, in screen order: the header Back sits outside main. */
function rowButtons(): HTMLElement[] {
  return within(screen.getByRole('main')).queryAllByRole('button');
}

function description(element: HTMLElement): string | null {
  const id = element.getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent ?? null;
}

async function openEditor(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: exercisesCopy.edit.label(name) }));
  return within(await screen.findByRole('dialog', { name: exercisesCopy.edit.title }));
}

function rename(dialog: ReturnType<typeof within>, name: string) {
  fireEvent.change(dialog.getByLabelText(exercisesCopy.create.name), { target: { value: name } });
}

describe('Custom exercises screen', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.clear();
  });

  afterEach(async () => {
    cleanup();
    loader.override = null;
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await db.exercises.clear();
  });

  it('opens from Settings and lists only the active custom exercises in name order', async () => {
    await db.exercises.bulkPut([ZERCHER, ROW, ARCHIVED, BUNDLED]);
    open('/settings');

    fireEvent.click(
      await screen.findByRole('link', { name: settingsCopy.exercises.customName(2) }),
    );

    expect(await screen.findByRole('heading', { name: copy.title, level: 1 })).toBeTruthy();
    expect(window.location.hash).toBe('#/settings/exercises');
    await waitFor(() => expect(rowButtons()).toHaveLength(2));
    const [first, second] = rowButtons() as [HTMLElement, HTMLElement];
    expect(first.getAttribute('aria-label')).toBe(exercisesCopy.edit.label('Cable Row'));
    expect(description(first)).toBe('Cable · Lats');
    expect(second.getAttribute('aria-label')).toBe(exercisesCopy.edit.label('Zercher Squat'));
    expect(description(second)).toBe('Barbell · Quadriceps');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('edits the tapped exercise on the same row and shows the new name at once', async () => {
    await db.exercises.bulkPut([ZERCHER, ROW, BUNDLED]);
    open('/settings/exercises');

    const dialog = await openEditor('Cable Row');
    expect((dialog.getByLabelText(exercisesCopy.create.name) as HTMLInputElement).value).toBe(
      'Cable Row',
    );
    rename(dialog, 'Seated Cable Row');
    fireEvent.click(dialog.getByRole('button', { name: exercisesCopy.edit.submit }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      await screen.findByRole('button', { name: exercisesCopy.edit.label('Seated Cable Row') }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: exercisesCopy.edit.label('Cable Row') }),
    ).toBeNull();
    expect((await db.exercises.get(ROW.id))?.name).toBe('Seated Cable Row');
    expect(await db.exercises.count()).toBe(3);
  });

  it('shows the empty state and no row when there is no custom exercise', async () => {
    await db.exercises.bulkPut([BUNDLED, ARCHIVED]);
    open('/settings/exercises');

    expect(await screen.findByText(copy.emptyHeading)).toBeTruthy();
    expect(screen.getByText(copy.emptyBody)).toBeTruthy();
    expect(rowButtons()).toHaveLength(0);
  });

  it('shows the error line and keeps Back when the loader rejects', async () => {
    loader.override = () => Promise.reject(new Error('blocked'));
    open('/settings/exercises');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(copy.error);
    expect(screen.getByRole('button', { name: copy.back })).toBeTruthy();
  });

  it('shows only the header while the first answer is pending', async () => {
    loader.override = () => new Promise(() => {});
    open('/settings/exercises');

    expect(await screen.findByRole('heading', { name: copy.title, level: 1 })).toBeTruthy();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.queryByText(copy.emptyHeading)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

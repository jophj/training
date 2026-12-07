// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedBundledExercises } from '../../app/commands/seedExercises';
import { createTemplate } from '../../app/commands/templates';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { parseWorkoutFile } from '../../domain/workoutFile/format';
import { workoutsCopy } from '../copy/workouts';
import { render } from '../test/render';

const saveExport = vi.fn();
vi.mock('../../platform/fileExport', () => ({
  saveExport: (...args: unknown[]) => saveExport(...args),
}));

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

import { WorkoutFileSection } from './WorkoutFileSection';

async function reset() {
  await db.transaction('rw', [db.templates, db.exercises], async () => {
    await db.templates.clear();
    await db.exercises.where('source').equals('custom').delete();
  });
}

function chooseFile(text: string, name = 'workouts.json') {
  const input = screen.getByTestId('workout-file-input');
  const file = new File([text], name, { type: 'application/json' });
  fireEvent.change(input, { target: { files: [file] } });
}

function status(): string {
  return screen.getByTestId('workout-file-status').textContent ?? '';
}

async function benchRowId(): Promise<string> {
  const row = await db.exercises.where('nameKey').equals('barbell bench press').first();
  if (!row) throw new Error('Barbell Bench Press is not seeded');
  return row.id;
}

describe('Workout files card', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await seedBundledExercises(db);
    await reset();
  });

  afterEach(async () => {
    cleanup();
    vi.clearAllMocks();
    await reset();
  });

  it('disables Export workouts with no saved workouts', async () => {
    render(<WorkoutFileSection />);
    const button = (await screen.findByRole('button', {
      name: workoutsCopy.file.exportButton,
    })) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(true));
  });

  it('exports every saved workout in list order through saveExport', async () => {
    const bench = await benchRowId();
    const rdl = await db.exercises.where('nameKey').equals('romanian deadlift').first();
    if (!rdl) throw new Error('Romanian Deadlift is not seeded');
    await createTemplate(db, { name: 'Push', label: 'Push', exerciseIds: [bench] }, () => 1000);
    await createTemplate(
      db,
      { name: 'Pull', label: 'Pull day', exerciseIds: [rdl.id, bench] },
      () => 2000,
    );
    saveExport.mockResolvedValue('downloaded');
    render(<WorkoutFileSection />);

    const button = (await screen.findByRole('button', {
      name: workoutsCopy.file.exportButton,
    })) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);

    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1));
    const [fileName, json, title] = saveExport.mock.calls[0] as [string, string, string];
    expect(fileName).toMatch(/^training-workouts-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    expect(title).toBe(workoutsCopy.file.shareTitle);
    const parsed = parseWorkoutFile(json);
    if (!parsed.ok) throw new Error(`export did not re-parse: ${parsed.reason} ${parsed.at}`);
    expect(parsed.file.workouts.map((workout) => workout.name)).toEqual(['Push', 'Pull']);
    expect(parsed.file.workouts[1]?.label).toBe('Pull day');
    expect(parsed.file.workouts[1]?.exercises.map((entry) => entry.name)).toEqual([
      rdl.name,
      'Barbell Bench Press',
    ]);
    await waitFor(() => expect(status()).toBe(workoutsCopy.file.exported(fileName)));
  });

  it('imports two workouts in file order and leaves the existing one untouched', async () => {
    const bench = await benchRowId();
    await createTemplate(db, { name: 'Existing', label: 'Existing', exerciseIds: [bench] });
    const before = await db.templates.toArray();
    render(<WorkoutFileSection />);

    chooseFile(
      JSON.stringify({
        format: 'training-workouts',
        version: 1,
        workouts: [
          {
            name: 'Push',
            exercises: [
              { name: '  barbell   bench press ', muscle: 'chest' },
              { name: 'Pendulum Squat Test', muscle: 'quadriceps', equipment: 'machine' },
            ],
          },
          { name: 'Pull', label: 'Pull day', exercises: [{ name: 'rdl', muscle: 'hamstrings' }] },
        ],
      }),
    );

    await waitFor(() => expect(status()).toBe(workoutsCopy.file.imported(2)));
    expect(screen.getByText(workoutsCopy.file.newExercises('Pendulum Squat Test'))).toBeTruthy();
    expect(requestBackup).toHaveBeenCalledWith('workout-change');

    const templates = (await db.templates.toArray()).sort(
      (a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1),
    );
    expect(templates.map((template) => template.name)).toEqual(['Existing', 'Push', 'Pull']);
    expect(templates[0]).toEqual(before[0]);
    expect(templates[1]?.label).toBe('Push');
    expect(templates[2]?.label).toBe('Pull day');

    expect(templates[1]?.slots[0]?.exerciseId).toBe(bench);
    const custom = await db.exercises.where('source').equals('custom').toArray();
    expect(custom).toHaveLength(1);
    expect(custom[0]).toMatchObject({
      name: 'Pendulum Squat Test',
      primaryMuscle: 'quadriceps',
      equipment: 'machine',
      loadType: 'external',
    });
    expect(templates[1]?.slots[1]?.exerciseId).toBe(custom[0]?.id);
    const rdl = await db.exercises.where('nameKey').equals('romanian deadlift').first();
    expect(templates[2]?.slots[0]?.exerciseId).toBe(rdl?.id);
  });

  it('downloads the AI skill as SKILL.md through saveExport', async () => {
    saveExport.mockResolvedValue('downloaded');
    render(<WorkoutFileSection />);

    fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.file.skillButton }));

    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1));
    const [fileName, text, title, mimeType] = saveExport.mock.calls[0] as [
      string,
      string,
      string,
      string,
    ];
    expect(fileName).toBe('SKILL.md');
    expect(text.split('\n')[1]).toBe('name: training-workouts');
    expect(title).toBe(workoutsCopy.file.skillShareTitle);
    expect(mimeType).toBe('text/markdown');
    await waitFor(() => expect(status()).toBe(workoutsCopy.file.skillSaved('SKILL.md')));
  });

  it('shows the skill failure line when saving the skill fails', async () => {
    saveExport.mockRejectedValue(new Error('boom'));
    render(<WorkoutFileSection />);

    fireEvent.click(await screen.findByRole('button', { name: workoutsCopy.file.skillButton }));

    await waitFor(() => expect(status()).toBe(workoutsCopy.file.skillFailed));
  });

  it('rejects a non-workouts file and a backup file without writing anything', async () => {
    render(<WorkoutFileSection />);
    const templates = await db.templates.count();
    const exercises = await db.exercises.count();

    chooseFile('{}');
    await waitFor(() => expect(status()).toBe(workoutsCopy.file.rejected.wrong_format));

    chooseFile(JSON.stringify({ app: 'training', formatVersion: 3 }));
    await waitFor(() => expect(status()).toBe(workoutsCopy.file.rejected.backup));

    expect(await db.templates.count()).toBe(templates);
    expect(await db.exercises.count()).toBe(exercises);
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

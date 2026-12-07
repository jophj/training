import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise } from '../../db/schema';
import {
  parseWorkoutFile,
  type WorkoutFile,
  type WorkoutFileWorkout,
} from '../../domain/workoutFile/format';
import { createExercise } from './createExercise';
import { bundledExerciseId, seedBundledExercises } from './seedExercises';
import { createTemplate } from './templates';
import { exportWorkouts, importWorkouts } from './workoutFile';

async function reset() {
  await db.transaction('rw', [db.templates, db.exercises], async () => {
    await db.templates.clear();
    await db.exercises.where('source').equals('custom').delete();
  });
}

async function bundledId(nameKey: string): Promise<string> {
  const row = await db.exercises.where('nameKey').equals(nameKey).first();
  if (!row) throw new Error(`${nameKey} is not seeded`);
  return row.id;
}

function fileOf(...workouts: WorkoutFileWorkout[]): WorkoutFile {
  return { format: 'training-workouts', version: 1, workouts };
}

async function listed() {
  return (await db.templates.toArray()).sort(
    (a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1),
  );
}

async function exerciseNames(templateIndex: number): Promise<string[]> {
  const template = (await listed())[templateIndex];
  const rows = await db.exercises.bulkGet(template?.slots.map((slot) => slot.exerciseId) ?? []);
  return rows.map((row) => row?.name ?? '?');
}

describe('workout file commands', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await seedBundledExercises(db);
    await reset();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await reset();
  });

  describe('round trip', () => {
    it('exports two workouts and imports them back with the same content', async () => {
      const created = await createExercise(db, {
        name: 'Weighted Dip Test',
        equipment: 'body only',
        primaryMuscle: 'triceps',
        loadType: 'bodyweight',
      });
      if (created.kind !== 'created') throw new Error('custom exercise not created');
      const bench = await bundledId('barbell bench press');
      await createTemplate(
        db,
        { name: 'Push', label: 'Push A', exerciseIds: [bench, created.exerciseId] },
        () => 1000,
      );
      await createTemplate(
        db,
        { name: 'Legs', label: 'Legs', exerciseIds: [await bundledId('romanian deadlift')] },
        () => 2000,
      );

      const exported = await exportWorkouts(db, null, () =>
        new Date(2026, 11, 4, 18, 42).getTime(),
      );
      expect(exported.count).toBe(2);
      expect(exported.fileName).toBe('training-workouts-2026-12-04-1842.json');
      const parsed = parseWorkoutFile(exported.json);
      if (!parsed.ok) throw new Error(`re-parse failed: ${parsed.reason} ${parsed.at}`);

      await reset();
      const outcome = await importWorkouts(db, parsed.file);
      expect(outcome).toEqual({
        kind: 'imported',
        workouts: 2,
        newExercises: ['Weighted Dip Test'],
      });

      const templates = await listed();
      expect(templates.map((template) => [template.name, template.label])).toEqual([
        ['Push', 'Push A'],
        ['Legs', 'Legs'],
      ]);
      expect(await exerciseNames(0)).toEqual(['Barbell Bench Press', 'Weighted Dip Test']);
      expect(await exerciseNames(1)).toEqual(['Romanian Deadlift']);
      const custom = await db.exercises.where('source').equals('custom').toArray();
      expect(custom).toHaveLength(1);
      expect(custom[0]).toMatchObject({
        primaryMuscle: 'triceps',
        equipment: 'body only',
        loadType: 'bodyweight',
      });
    });
  });

  describe('export', () => {
    it('exports only the given workout', async () => {
      const bench = await bundledId('barbell bench press');
      const first = await createTemplate(
        db,
        { name: 'One', label: 'One', exerciseIds: [bench] },
        () => 1000,
      );
      await createTemplate(db, { name: 'Two', label: 'Two', exerciseIds: [bench] }, () => 2000);
      if (first.kind !== 'created') throw new Error('not created');

      const exported = await exportWorkouts(db, [first.templateId, 'missing']);
      const parsed = parseWorkoutFile(exported.json);
      if (!parsed.ok) throw new Error('re-parse failed');
      expect(exported.count).toBe(1);
      expect(parsed.file.workouts.map((workout) => workout.name)).toEqual(['One']);
    });

    it('skips a slot whose exercise row is missing and a workout left with no exercises', async () => {
      const bench = await bundledId('barbell bench press');
      const now = 1000;
      await db.templates.bulkAdd([
        {
          id: 't1',
          name: 'Half gone',
          label: 'Half gone',
          labelKey: 'half gone',
          slots: [
            { slotId: 's1', exerciseId: 'missing:row' },
            { slotId: 's2', exerciseId: bench },
          ],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 't2',
          name: 'All gone',
          label: 'All gone',
          labelKey: 'all gone',
          slots: [{ slotId: 's3', exerciseId: 'missing:other' }],
          createdAt: now + 1,
          updatedAt: now + 1,
        },
      ]);

      const exported = await exportWorkouts(db);
      const parsed = parseWorkoutFile(exported.json);
      if (!parsed.ok) throw new Error('re-parse failed');
      expect(exported.count).toBe(1);
      expect(parsed.file.workouts[0]?.name).toBe('Half gone');
      expect(parsed.file.workouts[0]?.exercises.map((entry) => entry.name)).toEqual([
        'Barbell Bench Press',
      ]);
    });

    it('writes an empty workouts list as count 0', async () => {
      expect((await exportWorkouts(db)).count).toBe(0);
    });
  });

  describe('matching', () => {
    it('matches an exact name regardless of case and spaces', async () => {
      const outcome = await importWorkouts(
        db,
        fileOf({ name: 'A', exercises: [{ name: '  BARBELL   bench PRESS ', muscle: 'chest' }] }),
      );
      expect(outcome).toEqual({ kind: 'imported', workouts: 1, newExercises: [] });
      expect((await listed())[0]?.slots[0]?.exerciseId).toBe(
        await bundledId('barbell bench press'),
      );
    });

    it('matches an alias', async () => {
      await importWorkouts(
        db,
        fileOf({ name: 'A', exercises: [{ name: 'RDL', muscle: 'hamstrings' }] }),
      );
      expect((await listed())[0]?.slots[0]?.exerciseId).toBe(await bundledId('romanian deadlift'));
    });

    it('resolves a shared alias to the higher boost', async () => {
      await importWorkouts(
        db,
        fileOf({ name: 'A', exercises: [{ name: 'ohp', muscle: 'shoulders' }] }),
      );
      expect((await listed())[0]?.slots[0]?.exerciseId).toBe(
        bundledExerciseId('Standing_Military_Press'),
      );
    });

    it('does not match an archived exercise and creates a new custom row', async () => {
      const id = await bundledId('barbell bench press');
      await db.exercises.update(id, { archivedAt: 1 });
      const outcome = await importWorkouts(
        db,
        fileOf({
          name: 'A',
          exercises: [{ name: 'Barbell Bench Press', muscle: 'chest', equipment: 'barbell' }],
        }),
      );
      expect(outcome).toEqual({
        kind: 'imported',
        workouts: 1,
        newExercises: ['Barbell Bench Press'],
      });
      const slot = (await listed())[0]?.slots[0];
      expect(slot?.exerciseId).not.toBe(id);
      const row = await db.exercises.get(slot?.exerciseId ?? '');
      expect(row?.source).toBe('custom');
    });

    it('creates one row for the same unknown name in two workouts and lists it once', async () => {
      const entry = {
        name: 'Pendulum Squat Test',
        muscle: 'quadriceps',
        equipment: 'machine',
      } as const;
      const outcome = await importWorkouts(
        db,
        fileOf(
          { name: 'A', exercises: [entry] },
          { name: 'B', exercises: [{ ...entry, name: 'pendulum squat test' }] },
        ),
      );
      expect(outcome).toEqual({
        kind: 'imported',
        workouts: 2,
        newExercises: ['Pendulum Squat Test'],
      });
      expect(await db.exercises.where('source').equals('custom').count()).toBe(1);
      const [a, b] = await listed();
      expect(a?.slots[0]?.exerciseId).toBe(b?.slots[0]?.exerciseId);
    });

    it('keeps one slot when an exercise repeats in a workout', async () => {
      await importWorkouts(
        db,
        fileOf({
          name: 'A',
          exercises: [
            { name: 'Barbell Bench Press', muscle: 'chest' },
            { name: 'barbell bench press', muscle: 'chest' },
          ],
        }),
      );
      expect((await listed())[0]?.slots).toHaveLength(1);
    });

    it('gives a new body only exercise the bodyweight load type', async () => {
      await importWorkouts(
        db,
        fileOf({
          name: 'A',
          exercises: [{ name: 'Strict Ring Test', muscle: 'lats', equipment: 'body only' }],
        }),
      );
      const row = (await db.exercises.where('source').equals('custom').toArray())[0] as Exercise;
      expect(row.loadType).toBe('bodyweight');
      expect(row.equipment).toBe('body only');
    });

    it('gives a new exercise with no equipment the other equipment and external load', async () => {
      await importWorkouts(
        db,
        fileOf({
          name: 'A',
          exercises: [
            { name: 'Mystery Move A', muscle: 'chest' },
            { name: 'Mystery Move B', muscle: 'chest', equipment: null },
          ],
        }),
      );
      const rows = await db.exercises.where('source').equals('custom').toArray();
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.equipment).toBe('other');
        expect(row.loadType).toBe('external');
      }
    });

    it('uses the name as the label when the label is absent or blank', async () => {
      await importWorkouts(
        db,
        fileOf(
          { name: 'Push', exercises: [{ name: 'Barbell Bench Press', muscle: 'chest' }] },
          {
            name: 'Pull',
            label: '',
            exercises: [{ name: 'Barbell Bench Press', muscle: 'chest' }],
          },
        ),
      );
      expect((await listed()).map((template) => template.label)).toEqual(['Push', 'Pull']);
    });
  });

  describe('atomic and additive', () => {
    it('adds nothing when a later workout fails, including the custom row an earlier one created', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const templates = await db.templates.count();
      const exercises = await db.exercises.count();
      const outcome = await importWorkouts(
        db,
        fileOf(
          {
            name: 'Good',
            exercises: [
              { name: 'Pendulum Squat Test', muscle: 'quadriceps', equipment: 'machine' },
            ],
          },
          { name: '   ', exercises: [{ name: 'Barbell Bench Press', muscle: 'chest' }] },
        ),
      );
      expect(outcome).toEqual({ kind: 'failed' });
      expect(await db.templates.count()).toBe(templates);
      expect(await db.exercises.count()).toBe(exercises);
      expect(await db.exercises.where('source').equals('custom').count()).toBe(0);
    });

    it('keeps an existing workout with the same name and adds the new one', async () => {
      const bench = await bundledId('barbell bench press');
      await createTemplate(db, { name: 'Push', label: 'Push', exerciseIds: [bench] }, () => 1000);
      const before = (await listed())[0];

      await importWorkouts(
        db,
        fileOf({ name: 'Push', exercises: [{ name: 'RDL', muscle: 'hamstrings' }] }),
      );

      const after = await listed();
      expect(after).toHaveLength(2);
      expect(after[0]).toEqual(before);
      expect(after[1]?.name).toBe('Push');
    });

    it('logs only the error name when it fails', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await importWorkouts(
        db,
        fileOf({ name: '   ', exercises: [{ name: 'Secret Lift Name', muscle: 'chest' }] }),
      );
      const logged = warn.mock.calls.flat().join(' ');
      expect(logged).not.toContain('Secret Lift Name');
    });
  });
});

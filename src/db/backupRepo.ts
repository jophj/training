import type { AllData } from '../domain/backup/serialize';
import { DATA_TABLE_NAMES, type TrainingDb } from './schema';

/**
 * Reads the seven data tables inside ONE read transaction, so the export is a consistent
 * snapshot even if the app writes while it runs. The meta table (device-local rows) is neither
 * part of the transaction nor of the result.
 */
export function readAllData(database: TrainingDb): Promise<AllData> {
  const tables = DATA_TABLE_NAMES.map((name) => database[name]);
  return database.transaction('r', tables, async () => {
    const [exercises, templates, sessions, sessionExercises, sets, bodyweights, settings] =
      await Promise.all([
        database.exercises.toArray(),
        database.templates.toArray(),
        database.sessions.toArray(),
        database.sessionExercises.toArray(),
        database.sets.toArray(),
        database.bodyweights.toArray(),
        database.settings.toArray(),
      ]);
    return { exercises, templates, sessions, sessionExercises, sets, bodyweights, settings };
  });
}

/**
 * Replaces the seven data tables with `data` inside ONE read-write transaction: every table is
 * cleared and bulk-added, and any failure (for example a duplicate primary key) aborts the
 * transaction so every previous row is still there. The meta table (device-local rows) is outside
 * the transaction scope and is never touched by an import. Nothing inside the callback awaits a
 * non-Dexie promise, so the transaction cannot auto-commit early.
 */
export function replaceAllData(database: TrainingDb, data: AllData): Promise<void> {
  const tables = DATA_TABLE_NAMES.map((name) => database[name]);
  return database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((table) => table.clear()));
    await database.exercises.bulkAdd(data.exercises);
    await database.templates.bulkAdd(data.templates);
    await database.sessions.bulkAdd(data.sessions);
    await database.sessionExercises.bulkAdd(data.sessionExercises);
    await database.sets.bulkAdd(data.sets);
    await database.bodyweights.bulkAdd(data.bodyweights);
    await database.settings.bulkAdd(data.settings);
  });
}

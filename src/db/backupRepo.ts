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

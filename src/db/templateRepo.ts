import { loadTypeLookup, sessionFigures } from '../domain/history/figures';
import { findBaseline, loadBodyweights } from './comparisonRepo';
import type { Exercise, Template, TrainingDb } from './schema';

export type SavedWorkoutRow = {
  template: Template;
  exerciseCount: number;
  /**
   * The newest finished session with the workout's label key that has a working set, whatever its
   * origin, with its volume; null when the label was never done. Computed on read, never stored.
   */
  last: { localDate: string; volumeCentikg: number } | null;
};

/**
 * Every saved workout in creation order (createdAt, then id), each with when its label was last
 * done and how much volume that session moved (D-03, D-24). Only the label key decides: a session
 * that did not start from the workout still counts, and one started from it under another label
 * does not. The templates table is indexed only by id and updatedAt, so the order is made in
 * memory: a personal list stays far under a hundred rows.
 */
export async function listSavedWorkouts(database: TrainingDb): Promise<SavedWorkoutRow[]> {
  const templates = await database.templates.toArray();
  templates.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const bodyweights = await loadBodyweights(database);
  return Promise.all(
    templates.map(async (template): Promise<SavedWorkoutRow> => {
      // No session is excluded: the empty id matches none.
      const baseline = await findBaseline(database, template.labelKey, '');
      const last =
        baseline === null
          ? null
          : {
              localDate: baseline.session.localDate,
              volumeCentikg: sessionFigures({
                session: baseline.session,
                sets: baseline.sets,
                loadTypeOf: loadTypeLookup(baseline.exercises.values()),
                bodyweights,
              }).volumeCentikg,
            };
      return { template, exerciseCount: template.slots.length, last };
    }),
  );
}

export type TemplateDetail = {
  template: Template;
  /** Exercise rows by id; a slot whose row is missing has no entry (shown as Unknown exercise). */
  exercises: Map<string, Exercise>;
};

/** One saved workout with its exercise rows. Null when the workout does not exist. */
export async function loadTemplate(
  database: TrainingDb,
  templateId: string,
): Promise<TemplateDetail | null> {
  const template = await database.templates.get(templateId);
  if (!template) return null;
  const ids = [...new Set(template.slots.map((slot) => slot.exerciseId))];
  const rows = await database.exercises.bulkGet(ids);
  const exercises = new Map<string, Exercise>();
  for (const row of rows) {
    if (row) exercises.set(row.id, row);
  }
  return { template, exercises };
}

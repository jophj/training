import type { Exercise, Template, TrainingDb } from './schema';

export type SavedWorkoutRow = {
  template: Template;
  exerciseCount: number;
};

/**
 * Every saved workout in creation order (createdAt, then id). The templates table is indexed only
 * by id and updatedAt, so the order is made in memory: a personal list stays far under a hundred rows.
 */
export async function listSavedWorkouts(database: TrainingDb): Promise<SavedWorkoutRow[]> {
  const templates = await database.templates.toArray();
  templates.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return templates.map((template) => ({ template, exerciseCount: template.slots.length }));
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

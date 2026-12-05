import type { Template, TrainingDb } from './schema';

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

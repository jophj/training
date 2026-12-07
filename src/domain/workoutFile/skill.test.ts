import { describe, expect, it } from 'vitest';
import { findCopyViolations } from '../../ui/copy/rules';
import { workoutsCopy } from '../../ui/copy/workouts';
import { BUNDLED_EXERCISES } from '../exercises/bundled.generated';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../exercises/types';
import { normalizeKey } from '../keys';
import { parseWorkoutFile, WORKOUT_FILE_FORMAT } from './format';
import { buildWorkoutSkill, WORKOUT_SKILL_FILE_NAME } from './skill';
import skillTemplate from './skill.md?raw';

const skill = buildWorkoutSkill();

function jsonBlocks(text: string): string[] {
  return [...text.matchAll(/```json\n([\s\S]*?)\n```/g)].map((match) => match[1] ?? '');
}

describe('buildWorkoutSkill: frontmatter', () => {
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? '';
  const fields = new Map(
    frontmatter.split('\n').map((entry) => {
      const at = entry.indexOf(': ');
      return [entry.slice(0, at), entry.slice(at + 2)] as const;
    }),
  );

  it('starts with a frontmatter block that names the skill', () => {
    expect(skill.startsWith('---\n')).toBe(true);
    expect(fields.get('name')).toBe('training-workouts');
    expect(fields.get('name')).toMatch(/^[a-z0-9-]{1,64}$/);
  });

  it('has a one-line description of at most 1024 characters without angle brackets', () => {
    const description = fields.get('description') ?? '';
    expect(description).not.toBe('');
    expect(description.length).toBeLessThanOrEqual(1024);
    expect(description).not.toMatch(/[<>]/);
    expect(frontmatter.split('\n')).toHaveLength(2);
  });

  it('is saved as SKILL.md', () => {
    expect(WORKOUT_SKILL_FILE_NAME).toBe('SKILL.md');
  });
});

describe('buildWorkoutSkill: example', () => {
  const blocks = jsonBlocks(skill);
  const bundledByKey = new Map(BUNDLED_EXERCISES.map((entry) => [normalizeKey(entry.name), entry]));

  it('has json blocks that parse with the import parser, the first with several workouts', () => {
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    for (const block of blocks) {
      const result = parseWorkoutFile(block);
      if (!result.ok) throw new Error(`example does not parse: ${result.reason} at ${result.at}`);
    }
    const first = parseWorkoutFile(blocks[0] ?? '');
    expect(first.ok && first.file.workouts.length).toBeGreaterThanOrEqual(2);
  });

  it('uses the catalogue muscle for every catalogue exercise and shows the custom path once', () => {
    const parsed = parseWorkoutFile(blocks[0] ?? '');
    if (!parsed.ok) throw new Error('example must parse');
    const exercises = parsed.file.workouts.flatMap((workout) => workout.exercises);
    let custom = 0;
    for (const entry of exercises) {
      const bundled = bundledByKey.get(normalizeKey(entry.name));
      if (bundled) {
        expect(entry.muscle, entry.name).toBe(bundled.primaryMuscle);
      } else if (entry.equipment) {
        custom += 1;
      }
    }
    expect(custom).toBeGreaterThanOrEqual(1);
  });
});

describe('buildWorkoutSkill: vocabulary and drift', () => {
  it('lists every muscle, every equipment value and every bundled exercise name', () => {
    for (const value of [...MUSCLE_VALUES, ...EQUIPMENT_VALUES]) {
      expect(skill, value).toContain(value);
    }
    for (const entry of BUNDLED_EXERCISES) {
      expect(skill, entry.name).toContain(entry.name);
    }
  });

  it('names the file format and the in-app path the skill describes', () => {
    expect(skill).toContain(WORKOUT_FILE_FORMAT);
    expect(skill).toContain(workoutsCopy.file.heading);
    expect(skill).toContain(workoutsCopy.file.importButton);
  });

  it('has no motivational copy in the template', () => {
    expect(findCopyViolations(skillTemplate)).toEqual([]);
  });

  it('stays under 64 KB and ends with a newline', () => {
    expect(new TextEncoder().encode(skill).length).toBeLessThan(64 * 1024);
    expect(skill.endsWith('\n')).toBe(true);
  });
});

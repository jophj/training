import { BUNDLED_EXERCISES } from '../exercises/bundled.generated';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../exercises/types';
// Imported as raw text so the template is inside the JS bundle and works offline (PWA and APK).
import skillTemplate from './skill.md?raw';

export const WORKOUT_SKILL_FILE_NAME = 'SKILL.md';

/**
 * The SKILL.md text: the static template plus the allowed values and every bundled exercise name,
 * generated from the catalogue so the lists cannot drift. Pure: no user data and no custom
 * exercises, so the file can be shared.
 */
export function buildWorkoutSkill(): string {
  const names = MUSCLE_VALUES.flatMap((muscle) => {
    const group = BUNDLED_EXERCISES.filter((entry) => entry.primaryMuscle === muscle).map(
      (entry) => entry.name,
    );
    return group.length === 0 ? [] : [`- ${muscle}: ${group.join('; ')}`];
  });

  return [
    skillTemplate.trim(),
    '',
    '## Allowed values',
    '',
    `Muscle: ${MUSCLE_VALUES.join(', ')}`,
    '',
    `Equipment: ${EQUIPMENT_VALUES.join(', ')}`,
    '',
    '## Exercise names',
    '',
    'Use these names exactly. They are grouped by muscle, which is the muscle value to use.',
    '',
    ...names,
    '',
  ].join('\n');
}

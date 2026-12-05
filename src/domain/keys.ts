// Normalisation of user-typed names and labels into comparison keys.

/** Longest session label, in characters. */
export const LABEL_MAX = 40;
/** Longest exercise name, in characters. */
export const EXERCISE_NAME_MAX = 60;

/** Trim and collapse inner whitespace runs to one space. */
function tidy(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** The comparison key of a label or name: trimmed, whitespace collapsed, lowercase. */
export function normalizeKey(text: string): string {
  return tidy(text).toLowerCase();
}

/** The stored form of a session label: trimmed, whitespace collapsed, cut to LABEL_MAX. */
export function cleanLabel(text: string): string {
  return tidy(text).slice(0, LABEL_MAX);
}

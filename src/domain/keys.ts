// Normalisation of user-typed names and labels into comparison keys.

/** Longest session label, in characters. */
export const LABEL_MAX = 40;
/** Longest exercise name, in characters. */
export const EXERCISE_NAME_MAX = 60;

/** NFKC-fold, trim and collapse inner whitespace runs to one space. */
function tidy(text: string): string {
  return text.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

/** The comparison key of a label or name: trimmed, whitespace collapsed, lowercase. */
export function normalizeKey(text: string): string {
  return tidy(text).toLowerCase();
}

/**
 * The stored form of a session label: NFKC, trimmed, whitespace collapsed, cut to LABEL_MAX code
 * points (never inside a surrogate pair). A cut that lands after a space drops that space.
 */
export function cleanLabel(text: string): string {
  return Array.from(tidy(text)).slice(0, LABEL_MAX).join('').trimEnd();
}

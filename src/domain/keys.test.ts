import { describe, expect, it } from 'vitest';
import { cleanLabel, EXERCISE_NAME_MAX, LABEL_MAX, normalizeKey } from './keys';

const GRINNING = String.fromCodePoint(0x1f600);
const FULLWIDTH_PUSH = String.fromCodePoint(0xff30, 0xff35, 0xff33, 0xff28);

describe('normalizeKey', () => {
  it('trims, collapses inner whitespace and lowercases', () => {
    expect(normalizeKey('  Push  Day ')).toBe('push day');
  });

  it('folds full-width letters with NFKC', () => {
    expect(normalizeKey(FULLWIDTH_PUSH)).toBe('push');
  });

  it('keeps diacritics', () => {
    expect(normalizeKey('Côté')).toBe('côté');
  });

  it('returns an empty key for an empty string', () => {
    expect(normalizeKey('')).toBe('');
  });
});

describe('cleanLabel', () => {
  it('trims and collapses whitespace but keeps the typed casing', () => {
    expect(cleanLabel('  Push   Day ')).toBe('Push Day');
  });

  it('applies NFKC to the stored label', () => {
    expect(cleanLabel(FULLWIDTH_PUSH)).toBe('PUSH');
  });

  it('cuts at 40 code points after collapsing whitespace', () => {
    const typed = `${'ab '.repeat(20)}end`;
    const cleaned = cleanLabel(typed);
    expect([...cleaned]).toHaveLength(LABEL_MAX);
    expect(cleaned).toBe(typed.replace(/\s+/g, ' ').slice(0, LABEL_MAX));
  });

  it('does not split a surrogate pair at the cut', () => {
    const typed = `${'a'.repeat(LABEL_MAX - 1)}${GRINNING}b`;
    expect(cleanLabel(typed)).toBe(`${'a'.repeat(LABEL_MAX - 1)}${GRINNING}`);
  });

  it('drops a space left at the end by the cut', () => {
    expect(cleanLabel(`${'a'.repeat(LABEL_MAX - 1)} bc`)).toBe('a'.repeat(LABEL_MAX - 1));
  });

  it('returns an empty string for whitespace only', () => {
    expect(cleanLabel('   ')).toBe('');
  });
});

describe('limits', () => {
  it('caps labels at 40 and exercise names at 60', () => {
    expect(LABEL_MAX).toBe(40);
    expect(EXERCISE_NAME_MAX).toBe(60);
  });
});

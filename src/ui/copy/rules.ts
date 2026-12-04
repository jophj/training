// PLAT-04: the app carries no motivational copy. This module holds the rule only;
// it deliberately contains no copy leaves and is excluded from the catalog walk.

// Whole-word terms. Each matches on word boundaries with an optional inflection
// suffix (s, es, ed, ing), so "streaks", "badges" and "crushed" are caught while
// "greater" is not. Multi-word terms allow the suffix on their last word.
const WHOLE_WORD_TERMS = [
  'streak',
  'badge',
  'great',
  'awesome',
  'amazing',
  'nice',
  'crush',
  'beast',
  'keep it up',
  'you got this',
  'proud',
  'milestone',
  'achievement',
  'level up',
  'well done',
  'champion',
] as const;

// Prefix terms match any word that starts with them (congrats, unlocked, ...).
const PREFIX_TERMS = ['congrat', 'unlock'] as const;

export const BANNED_TERMS: readonly string[] = [...WHOLE_WORD_TERMS, ...PREFIX_TERMS];

const WORD_START = '(?<![\\p{L}\\p{N}])';
const WORD_END = '(?![\\p{L}\\p{N}])';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wholeWordPattern(term: string): RegExp {
  const body = term.split(' ').map(escapeRegExp).join('\\s+');
  return new RegExp(`${WORD_START}${body}(?:s|es|ed|ing)?${WORD_END}`, 'iu');
}

function prefixPattern(term: string): RegExp {
  return new RegExp(`${WORD_START}${escapeRegExp(term)}[\\p{L}\\p{N}]*`, 'iu');
}

const TERM_PATTERNS: readonly { term: string; pattern: RegExp }[] = [
  ...WHOLE_WORD_TERMS.map((term) => ({ term, pattern: wholeWordPattern(term) })),
  ...PREFIX_TERMS.map((term) => ({ term, pattern: prefixPattern(term) })),
];

// Emoji: pictographic characters, flag emoji (pairs of regional indicators) and
// keycap emoji (a character followed by U+20E3 COMBINING ENCLOSING KEYCAP).
// Plain digits and ASCII punctuation other than "!" never match.
const EMOJI_PATTERN = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/gu;

export function findCopyViolations(text: string): string[] {
  const violations: string[] = [];

  if (text.includes('!')) {
    violations.push('contains an exclamation mark');
  }

  const emoji = text.match(EMOJI_PATTERN);
  if (emoji) {
    violations.push(`contains emoji (${[...new Set(emoji)].join(' ')})`);
  }

  for (const { term, pattern } of TERM_PATTERNS) {
    const match = pattern.exec(text);
    if (match) {
      violations.push(`contains banned term "${term}" (matched "${match[0]}")`);
    }
  }

  return violations;
}

export type AttributeLiteral = { attribute: string; value: string };

// Accessibility and label attributes whose text must come from the copy catalog,
// not from a string literal in TSX. Biome's noJsxLiterals already blocks JSX text children.
const LITERAL_ATTRIBUTE_PATTERN =
  /(?<![\w-])(aria-label|title|alt|placeholder|label)\s*=\s*(?:\{\s*)?(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)/g;

export function findAttributeLiterals(source: string): AttributeLiteral[] {
  const found: AttributeLiteral[] = [];
  for (const match of source.matchAll(LITERAL_ATTRIBUTE_PATTERN)) {
    const [, attribute, doubleQuoted, singleQuoted, template] = match;
    found.push({
      attribute: attribute ?? '',
      value: doubleQuoted ?? singleQuoted ?? template ?? '',
    });
  }
  return found;
}

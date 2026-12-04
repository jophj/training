import { describe, expect, it } from 'vitest';
import { findAttributeLiterals, findCopyViolations } from './rules';

type Leaf = { path: string; value: string };

// Built from code points so the source stays readable: GB flag, and keycap 1 (digit, VS16, U+20E3).
const FLAG_EMOJI = String.fromCodePoint(0x1f1ec, 0x1f1e7);
const KEYCAP_EMOJI = String.fromCodePoint(0x31, 0xfe0f, 0x20e3);

describe('findCopyViolations', () => {
  it('reports the exclamation mark and the praise term in "Great job!"', () => {
    const violations = findCopyViolations('Great job!').join('\n');
    expect(violations).toContain('exclamation mark');
    expect(violations).toContain('"great"');
  });

  it('reports the streak term and the emoji in "3-day streak" followed by a fire emoji', () => {
    const violations = findCopyViolations('3-day streak \u{1F525}').join('\n');
    expect(violations).toContain('"streak"');
    expect(violations).toContain('emoji');
  });

  it.each(['Badge unlocked', 'Keep it up', 'Congratulations', 'You got this', 'Level up'])(
    'reports a banned term in %j',
    (text) => {
      expect(findCopyViolations(text).join('\n')).toContain('banned term');
    },
  );

  it.each(['No sessions yet.', 'Last backup: 4 Dec 2026, 18:42'])('accepts %j', (text) => {
    expect(findCopyViolations(text)).toEqual([]);
  });

  it('does not match banned terms inside longer words ("greater than 3")', () => {
    expect(findCopyViolations('greater than 3')).toEqual([]);
  });

  it.each(['12', 'Sets 6', '3 x 8 @ 60 kg, RIR 2'])(
    'does not treat digits as emoji in %j',
    (text) => {
      expect(findCopyViolations(text)).toEqual([]);
    },
  );

  it.each(['3 streaks', 'No badges', '2 achievements', 'Milestones', 'Crushed it'])(
    'reports plurals and inflections in %j',
    (text) => {
      expect(findCopyViolations(text).join('\n')).toContain('banned term');
    },
  );

  it('reports a flag emoji (regional-indicator pair)', () => {
    expect(findCopyViolations(`Region ${FLAG_EMOJI}`).join('\n')).toContain('emoji');
  });

  it('reports a keycap emoji (digit, U+FE0F, U+20E3)', () => {
    expect(findCopyViolations(`Set ${KEYCAP_EMOJI}`).join('\n')).toContain('emoji');
  });
});

describe('findAttributeLiterals', () => {
  it('finds a string-literal aria-label', () => {
    expect(findAttributeLiterals('<button aria-label="Close">x</button>')).toEqual([
      { attribute: 'aria-label', value: 'Close' },
    ]);
  });

  it.each(['title', 'alt', 'placeholder', 'label'])('finds a literal %s attribute', (attribute) => {
    expect(findAttributeLiterals(`<Thing ${attribute}='Hello' />`)).toEqual([
      { attribute, value: 'Hello' },
    ]);
  });

  it('finds literals wrapped in a JSX expression container', () => {
    expect(findAttributeLiterals('<a aria-label={"Back"} title={`Home`} />')).toEqual([
      { attribute: 'aria-label', value: 'Back' },
      { attribute: 'title', value: 'Home' },
    ]);
  });

  it('ignores attributes whose value comes from the catalog', () => {
    expect(
      findAttributeLiterals('<a aria-label={shellCopy.train.settingsLabel} title={copy(1)} />'),
    ).toEqual([]);
  });

  it('ignores unrelated attributes and attribute-like text', () => {
    expect(findAttributeLiterals('<a className="icon" data-title="x" href="#/x" />')).toEqual([]);
  });
});

// Argument fills for function leaves, tried in order: numbers 0, 1, 2, then a string.
const SAMPLE_ARGUMENTS: readonly unknown[] = [0, 1, 2, 'x'];

function callWith(fn: (...args: unknown[]) => unknown, sample: unknown): unknown {
  return fn(...Array.from({ length: fn.length }, () => sample));
}

function collectLeaves(value: unknown, path: string, leaves: Leaf[]): void {
  if (typeof value === 'string') {
    leaves.push({ path, value });
    return;
  }
  if (typeof value === 'function') {
    for (const sample of SAMPLE_ARGUMENTS) {
      try {
        const result = callWith(value as (...args: unknown[]) => unknown, sample);
        if (typeof result === 'string') {
          leaves.push({ path: `${path}(${JSON.stringify(sample)})`, value: result });
        }
      } catch {
        // A sample the function cannot handle is skipped; the other samples still run.
      }
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      collectLeaves(child, path === '' ? key : `${path}.${key}`, leaves);
    }
  }
}

const catalogModules = Object.entries(
  import.meta.glob('./*.ts', { eager: true }) as Record<string, Record<string, unknown>>,
).filter(([file]) => file !== './rules.ts' && !/\.test\.ts$/.test(file));

describe('copy catalog', () => {
  it('discovers at least one copy module', () => {
    expect(catalogModules.length).toBeGreaterThan(0);
  });

  it('has no exclamation marks, emoji or praise, streak or badge wording in any module', () => {
    const failures: string[] = [];
    for (const [file, exports] of catalogModules) {
      const leaves: Leaf[] = [];
      for (const [name, value] of Object.entries(exports)) {
        collectLeaves(value, name, leaves);
      }
      for (const leaf of leaves) {
        for (const violation of findCopyViolations(leaf.value)) {
          failures.push(`${file} ${leaf.path}: ${violation} in ${JSON.stringify(leaf.value)}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

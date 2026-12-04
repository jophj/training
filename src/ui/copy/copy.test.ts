import { existsSync, readFileSync } from 'node:fs';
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

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&amp;/g, '&');
}

function htmlCopy(html: string): string[] {
  const texts: string[] = [];
  for (const match of html.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)) {
    texts.push(match[1] ?? '');
  }
  for (const match of html.matchAll(
    /<meta\s[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/gi,
  )) {
    texts.push(match[1] ?? '');
  }
  for (const match of html.matchAll(/\s(?:aria-label|title|alt|placeholder)=["']([^"']*)["']/gi)) {
    texts.push(match[1] ?? '');
  }
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, '\n');
  for (const line of body.split('\n')) {
    if (line.trim() !== '') {
      texts.push(line.trim());
    }
  }
  return texts.map(decodeEntities);
}

function stringsXmlValues(xml: string): string[] {
  const values: string[] = [];
  for (const match of xml.matchAll(/<string\s[^>]*>([\s\S]*?)<\/string>/g)) {
    values.push(decodeEntities((match[1] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"')));
  }
  return values;
}

function violationsIn(origin: string, texts: readonly string[]): string[] {
  return texts.flatMap((text) =>
    findCopyViolations(text).map(
      (violation) => `${origin}: ${violation} in ${JSON.stringify(text)}`,
    ),
  );
}

describe('copy outside the catalog', () => {
  it('index.html title and visible text pass', () => {
    const html = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8');
    const texts = htmlCopy(html);
    expect(texts).toContain('Training');
    expect(violationsIn('index.html', texts)).toEqual([]);
  });

  it('the HTML scanner rejects a praise title', () => {
    const html = '<html><head><title>Crush your goals!</title></head><body><p>Hi</p></body></html>';
    expect(violationsIn('sample.html', htmlCopy(html)).length).toBeGreaterThan(0);
  });

  it('the PWA manifest module (src/pwa/manifest.ts, once it exists) passes', () => {
    const modules = import.meta.glob('/src/pwa/manifest.ts', { eager: true }) as Record<
      string,
      Record<string, unknown>
    >;
    const texts: string[] = [];
    for (const exports of Object.values(modules)) {
      const leaves: Leaf[] = [];
      for (const [name, value] of Object.entries(exports)) {
        collectLeaves(value, name, leaves);
      }
      for (const leaf of leaves) {
        const key = leaf.path.split('.').pop() ?? '';
        if (['name', 'short_name', 'description'].includes(key)) {
          texts.push(leaf.value);
        }
      }
    }
    expect(violationsIn('src/pwa/manifest.ts', texts)).toEqual([]);
  });

  it('Android strings.xml (once it exists) passes', () => {
    const file = new URL('../../../android/app/src/main/res/values/strings.xml', import.meta.url);
    const texts = existsSync(file) ? stringsXmlValues(readFileSync(file, 'utf8')) : [];
    expect(violationsIn('android/app/src/main/res/values/strings.xml', texts)).toEqual([]);
  });

  it('the strings.xml scanner rejects a praise value', () => {
    const xml =
      '<resources><string name="app_name">Training</string><string name="x">Well done</string></resources>';
    expect(stringsXmlValues(xml)).toEqual(['Training', 'Well done']);
    expect(violationsIn('sample.xml', stringsXmlValues(xml)).length).toBeGreaterThan(0);
  });

  it('no TSX file uses a string literal for aria-label, title, alt, placeholder or label', () => {
    const sources = import.meta.glob('/src/**/*.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const failures: string[] = [];
    for (const [file, source] of Object.entries(sources)) {
      if (/\.test\.tsx$/.test(file)) {
        continue;
      }
      for (const literal of findAttributeLiterals(source)) {
        failures.push(
          `${file}: ${literal.attribute}=${JSON.stringify(literal.value)} must come from the copy catalog`,
        );
      }
    }
    expect(failures).toEqual([]);
  });

  it('the TSX scan fails on an in-memory sample with a literal aria-label', () => {
    const sample = 'export const X = () => <button aria-label="Close">{copy.x}</button>;';
    expect(findAttributeLiterals(sample)).toEqual([{ attribute: 'aria-label', value: 'Close' }]);
  });
});

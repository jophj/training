import { describe, expect, it } from 'vitest';
import { findCopyViolations } from './rules';

type Leaf = { path: string; value: string };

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

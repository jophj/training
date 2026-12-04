import { describe, expect, it } from 'vitest';
import { system } from './system';

describe('Chakra system', () => {
  it('makes the theme Button 48px by default (tap minimum) and keeps the default variants', () => {
    const button = system.getRecipe('button') as {
      defaultVariants?: { size?: string };
      variants?: { size?: Record<string, { h?: string }>; variant?: Record<string, unknown> };
    };
    expect(button.defaultVariants?.size).toBe('xl');
    expect(button.variants?.size?.xl?.h).toBe('12');
    expect(button.variants?.size?.md).toBeTruthy();
    expect(button.variants?.variant?.subtle).toBeTruthy();
    expect(system.token('sizes.12')).toBe('3rem');
  });

  it('carries the design colours and fonts', () => {
    const css = JSON.stringify(system.getTokenCss()).toLowerCase();
    for (const value of [
      '#0e0f11',
      '#17191c',
      '#f2f3f5',
      '#9ba1a9',
      '#2a2d32',
      '#c6f432',
      'space grotesk variable',
      'inter variable',
    ]) {
      expect(css).toContain(value);
    }
  });
});

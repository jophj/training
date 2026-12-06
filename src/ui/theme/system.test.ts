import { describe, expect, it } from 'vitest';
import { appColumnMaxW } from './layout';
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

  it('limits bottom sheets to the app column and keeps the Chakra drawer defaults', () => {
    type Positioner = Record<string, string | undefined>;
    const drawer = system.getSlotRecipe('drawer') as unknown as {
      slots?: string[];
      base?: { positioner?: Positioner };
      variants?: { placement?: Record<string, { positioner?: Positioner }> };
    };
    const bottom = drawer.variants?.placement?.bottom?.positioner;
    expect(bottom?.maxW).toBe(appColumnMaxW);
    expect(bottom?.insetInlineEnd).toBe('0');
    expect(bottom?.mx).toBe('auto');
    expect(bottom?.justifyContent).toBe('stretch');
    expect(bottom?.alignItems).toBe('flex-end');
    expect(drawer.slots).toEqual(expect.arrayContaining(['backdrop', 'positioner', 'content']));
    expect(drawer.base?.positioner?.width).toBe('100vw');
    expect(drawer.variants?.placement?.end?.positioner?.maxW).toBeUndefined();
  });

  it('has a danger palette for destructive actions, the same in light and dark', () => {
    const layer = system.getTokenCss()['@layer tokens'] as Record<string, Record<string, string>>;
    const selectors = Object.keys(layer).filter((selector) => selector.includes('&,'));
    expect(selectors.length).toBe(2);
    for (const selector of selectors) {
      const vars = layer[selector] ?? {};
      expect(vars['--chakra-colors-danger-solid']).toBe('#E5484D');
      expect(vars['--chakra-colors-danger-contrast']).toBe('#0E0F11');
      expect(vars['--chakra-colors-danger-fg']).toBe('#FF7B7F');
    }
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

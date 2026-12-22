import { render as baseRender, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppProvider } from '../AppProvider';
import { dropIdle } from '../data/liveData';

/**
 * Testing Library render that wraps the UI in the app provider (Chakra system). It starts without
 * preloaded answers, like a page load, so nothing carries over from an earlier render.
 */
export function render(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  dropIdle();
  return baseRender(ui, { ...options, wrapper: AppProvider });
}

/** Renders beside what is already on the page and keeps the preloaded answers. */
export function renderNext(ui: ReactElement) {
  return baseRender(ui, { wrapper: AppProvider });
}

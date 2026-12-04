import { render as baseRender, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppProvider } from '../AppProvider';

/** Testing Library render that wraps the UI in the app provider (Chakra system). */
export function render(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return baseRender(ui, { ...options, wrapper: AppProvider });
}

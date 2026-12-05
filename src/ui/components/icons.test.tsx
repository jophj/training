// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from '../test/render';
import {
  CheckIcon,
  CloseIcon,
  MoreIcon,
  NextSetIcon,
  PlusIcon,
  SearchIcon,
  SwapIcon,
  TrashIcon,
} from './icons';

const icons = [
  ['SearchIcon', SearchIcon],
  ['CloseIcon', CloseIcon],
  ['PlusIcon', PlusIcon],
  ['CheckIcon', CheckIcon],
  ['MoreIcon', MoreIcon],
  ['SwapIcon', SwapIcon],
  ['TrashIcon', TrashIcon],
  ['NextSetIcon', NextSetIcon],
] as const;

afterEach(cleanup);

describe('Phase 2 icons', () => {
  it.each(icons)('%s is a decorative stroked svg unless given a label', (_name, Component) => {
    const { container } = render(<Component />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('role')).toBeNull();
    expect(svg?.getAttribute('stroke')).toBe('currentColor');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it.each(icons)('%s exposes its label as an image name', (_name, Component) => {
    render(<Component label="Icon name" />);
    const svg = screen.getByRole('img', { name: 'Icon name' });
    expect(svg.getAttribute('aria-hidden')).toBeNull();
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shellCopy } from '../copy/shell';
import { render } from '../test/render';
import { UpdatePromptView } from './UpdatePrompt';

afterEach(cleanup);

describe('UpdatePromptView', () => {
  it('renders nothing when no update is waiting', () => {
    const { container } = render(
      <UpdatePromptView needRefresh={false} onReload={vi.fn()} onDismiss={vi.fn()} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('shows the update line with Reload and Later when an update is waiting', () => {
    render(<UpdatePromptView needRefresh={true} onReload={vi.fn()} onDismiss={vi.fn()} />);
    expect(screen.getByText(shellCopy.update.line)).toBeTruthy();
    expect(screen.getByRole('button', { name: shellCopy.update.reload })).toBeTruthy();
    expect(screen.getByRole('button', { name: shellCopy.update.later })).toBeTruthy();
  });

  it('does not call onReload on render alone', () => {
    const onReload = vi.fn();
    render(<UpdatePromptView needRefresh={true} onReload={onReload} onDismiss={vi.fn()} />);
    expect(onReload).not.toHaveBeenCalled();
  });

  it('calls onReload exactly once when Reload is tapped', () => {
    const onReload = vi.fn();
    const onDismiss = vi.fn();
    render(<UpdatePromptView needRefresh={true} onReload={onReload} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: shellCopy.update.reload }));
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('calls onDismiss and not onReload when Later is tapped', () => {
    const onReload = vi.fn();
    const onDismiss = vi.fn();
    render(<UpdatePromptView needRefresh={true} onReload={onReload} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: shellCopy.update.later }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onReload).not.toHaveBeenCalled();
  });

  it('uses the theme Button (48px default size) for both actions', () => {
    render(<UpdatePromptView needRefresh={true} onReload={vi.fn()} onDismiss={vi.fn()} />);
    // The 48px tap minimum is enforced by the theme (button defaultVariants size xl = sizes.12 =
    // 3rem) and asserted in src/ui/theme/system.test.ts; here we only check the recipe applies.
    expect(
      screen
        .getByRole('button', { name: shellCopy.update.reload })
        .classList.contains('chakra-button'),
    ).toBe(true);
    expect(
      screen
        .getByRole('button', { name: shellCopy.update.later })
        .classList.contains('chakra-button'),
    ).toBe(true);
  });
});

// @vitest-environment happy-dom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import {
  dropIdle,
  FAILED,
  LOADING,
  onDiscard,
  peek,
  preload,
  type Query,
  useLiveData,
} from './liveData';

const read = vi.fn(async () => (await db.settings.get('probe'))?.value);
const probe: Query<unknown> = { key: 'probe', read };

function Show({ query }: { query: Query<unknown> }) {
  return <p data-testid="value">{String(useLiveData(query))}</p>;
}
const shown = () => screen.getByTestId('value').textContent;
const write = (value: string) => db.settings.put({ key: 'probe', value });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

describe('live data', () => {
  beforeEach(async () => {
    await bootDatabase(db);
    await write('one');
    read.mockClear();
  });

  afterEach(async () => {
    cleanup();
    dropIdle();
    await db.settings.clear();
  });

  it('gives a preloaded answer on the first render, without reading again', async () => {
    await preload(probe);
    render(<Show query={probe} />);
    expect(shown()).toBe('one');
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('is loading on the first render without a preload, then shows the answer', async () => {
    render(<Show query={probe} />);
    expect(shown()).toBe(LOADING);
    await waitFor(() => expect(shown()).toBe('one'));
  });

  it('drops a preloaded answer before the write that changed it resolves, and does not read', async () => {
    const dropped = vi.fn();
    const stop = onDiscard(dropped);
    await preload(probe);
    await write('two');
    expect(peek(probe)).toBe(LOADING);
    expect(dropped).toHaveBeenCalledTimes(1);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    stop();
  });

  it('keeps a shown answer live and never blanks it', async () => {
    await preload(probe);
    render(<Show query={probe} />);
    await act(() => write('two'));
    expect(shown()).not.toBe(LOADING);
    await waitFor(() => expect(shown()).toBe('two'));
  });

  it('does not hand a screen that opens during a re-read the old answer', async () => {
    await preload(probe);
    render(<Show query={probe} />);
    await act(async () => {
      await write('two');
      expect(peek(probe)).toBe(LOADING);
    });
  });

  it('keeps an answer after its screen closes', async () => {
    const { unmount } = render(<Show query={probe} />);
    await waitFor(() => expect(shown()).toBe('one'));
    unmount();
    expect(peek(probe)).toBe('one');
  });

  it('shows the previous answer while the read of a new key is loading', async () => {
    const other: Query<unknown> = { key: 'other', read: async () => 'other' };
    const { rerender } = render(<Show query={probe} />);
    await waitFor(() => expect(shown()).toBe('one'));
    rerender(<Show query={other} />);
    expect(shown()).toBe('one');
    await waitFor(() => expect(shown()).toBe('other'));
  });

  it('does not keep a failed preload; the screen reads again', async () => {
    read.mockRejectedValueOnce(new Error('read failed'));
    await preload(probe);
    expect(peek(probe)).toBe(LOADING);
    render(<Show query={probe} />);
    await waitFor(() => expect(shown()).toBe('one'));
  });

  it('shows a failed read as failed', async () => {
    read.mockRejectedValueOnce(new Error('read failed'));
    render(<Show query={probe} />);
    await waitFor(() => expect(shown()).toBe(FAILED));
  });

  it('keeps a limited number of answers for closed screens, the latest used', async () => {
    const many = Array.from({ length: 20 }, (_, index) => ({
      key: `many/${index}`,
      read: async () => index,
    }));
    for (const query of many) await preload(query);
    expect(peek(many[0] as Query<number>)).toBe(LOADING);
    expect(peek(many[19] as Query<number>)).toBe(19);
  });
});

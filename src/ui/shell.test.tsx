// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../db/boot';
import { db } from '../db/schema';
import { App } from './App';
import { settingsCopy } from './copy/settings';
import { shellCopy } from './copy/shell';
import { render } from './test/render';

function navLink(name: string): HTMLElement {
  const nav = screen.getByRole('navigation');
  return within(nav).getByRole('link', { name });
}

describe('bottom-nav shell', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
    window.location.hash = '#/';
  });

  it('shows exactly three tabs with Train active and aria-current=page', () => {
    render(<App />);
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      shellCopy.nav.train,
      shellCopy.nav.workouts,
      shellCopy.nav.stats,
    ]);
    expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBe('page');
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBeNull();
    expect(navLink(shellCopy.nav.stats).getAttribute('aria-current')).toBeNull();
  });

  it('opens Workouts from the nav with its title and one empty line', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.workouts));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.workouts.title })).toBeTruthy(),
    );
    expect(window.location.hash).toBe('#/workouts');
    expect(screen.getByText(shellCopy.workouts.empty)).toBeTruthy();
    expect(navLink(shellCopy.nav.workouts).getAttribute('aria-current')).toBe('page');
    expect(navLink(shellCopy.nav.train).getAttribute('aria-current')).toBeNull();
  });

  it('opens Stats from the nav with its title and one empty line', async () => {
    render(<App />);
    fireEvent.click(navLink(shellCopy.nav.stats));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.stats.title })).toBeTruthy(),
    );
    expect(window.location.hash).toBe('#/stats');
    expect(screen.getByText(shellCopy.stats.empty)).toBeTruthy();
    expect(navLink(shellCopy.nav.stats).getAttribute('aria-current')).toBe('page');
  });

  it('shows a date eyebrow and exactly one empty-state line on every tab', async () => {
    render(<App />);
    const tabs = [
      { tab: shellCopy.nav.train, empty: shellCopy.train.empty },
      { tab: shellCopy.nav.workouts, empty: shellCopy.workouts.empty },
      { tab: shellCopy.nav.stats, empty: shellCopy.stats.empty },
    ];

    for (const { tab, empty } of tabs) {
      fireEvent.click(navLink(tab));
      await waitFor(() => expect(screen.getByRole('heading', { name: tab })).toBeTruthy());

      const main = screen.getByRole('main');
      const eyebrow = within(main).getByRole('heading', { level: 1 }).previousElementSibling;
      expect(eyebrow?.textContent).toMatch(/^\w+ \d{1,2} \w{3}$/);
      expect(within(main).getAllByText(empty)).toHaveLength(1);
      expect(main.querySelectorAll('section')).toHaveLength(1);
    }
  });

  it('opens Settings from the Train gear without the bottom nav', async () => {
    render(<App />);
    const gear = screen.getAllByLabelText(shellCopy.train.settingsLabel)[0];
    if (!gear) throw new Error('Gear link missing');
    fireEvent.click(gear);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows Settings without the nav when opened directly at #/settings', async () => {
    window.location.hash = '#/settings';
    render(<App />);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('returns from Settings to Train with the nav through the back link', async () => {
    window.location.hash = '#/settings';
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );

    const back = screen.getAllByLabelText(settingsCopy.backLabel)[0];
    if (!back) throw new Error('Back link missing');
    await act(async () => {
      fireEvent.click(back);
    });

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: shellCopy.train.title })).toBeTruthy(),
    );
    expect(['#/', '']).toContain(window.location.hash);
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links).toHaveLength(3);
  });
});

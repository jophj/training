// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Session } from '../../db/schema';
import { localDay } from '../../domain/time';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';
import { Train } from '../screens/Train';
import { render, renderNext } from '../test/render';
import { LOADING, peek } from './liveData';
import { PRELOADED_SCREENS, queriesFor, sessionRecapQuery } from './queries';

const order: string[] = [];
vi.mock('./liveData', async (importActual) => {
  const actual = await importActual<typeof import('./liveData')>();
  return {
    ...actual,
    preload: (query: Parameters<typeof actual.preload>[0]) => {
      order.push(query.key);
      return actual.preload(query);
    },
  };
});

const DONE: Session = {
  id: 'done',
  label: 'Push',
  labelKey: 'push',
  status: 'finished',
  startedAt: Date.now() - 3 * 60 * 60_000,
  endedAt: Date.now() - 2 * 60 * 60_000,
  localDate: localDay(new Date()),
  timezone: 'UTC',
  sourceTemplateId: null,
  baseSlots: null,
  baseTemplateUpdatedAt: null,
  durationSeconds: 3600,
};

const isReady = (path: string) => queriesFor(path).every((query) => peek(query) !== LOADING);

describe('ScreenPreloader', () => {
  beforeEach(async () => {
    await bootDatabase(db);
    await db.sessions.put(DONE);
    order.length = 0;
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await db.sessions.clear();
  });

  it('reads the screen on display first, then has every other screen ready', async () => {
    window.location.hash = '#/history';
    render(<App />);
    await waitFor(() => expect(PRELOADED_SCREENS.every(isReady)).toBe(true));
    expect(order[0]).toBe(queriesFor('/history')[0]?.key);
    const first = (path: string) => order.indexOf(queriesFor(path).at(-1)?.key ?? '');
    expect(first('/')).toBeLessThan(first('/settings'));
    expect(first('/settings')).toBeLessThan(first('/stats'));
  });

  it('shows the whole Train screen on its first render once it is ready', async () => {
    window.location.hash = '#/stats';
    render(<App />);
    await waitFor(() => expect(isReady('/')).toBe(true));
    renderNext(<Train />);
    expect(screen.getByRole('button', { name: sessionCopy.train.improviseName })).toBeTruthy();
    expect(screen.getByText(workoutsCopy.list.emptyHeading)).toBeTruthy();
    expect(screen.getByText(/Push/)).toBeTruthy();
  });

  it('reads a dropped screen again', async () => {
    window.location.hash = '#/stats';
    render(<App />);
    await waitFor(() => expect(isReady('/history')).toBe(true));
    await act(async () => {
      await db.sessions.update('done', { label: 'Pull', labelKey: 'pull' });
    });
    expect(isReady('/history')).toBe(false);
    await waitFor(() => expect(isReady('/history')).toBe(true), { timeout: 3_000 });
  });

  it('reads a past session when its link is pressed', async () => {
    window.location.hash = '#/history';
    render(<App />);
    const link = (await screen.findByText('Push')).closest('a');
    if (!link) throw new Error('History row link missing');
    expect(peek(sessionRecapQuery('done'))).toBe(LOADING);
    fireEvent.pointerDown(link);
    await waitFor(() => expect(peek(sessionRecapQuery('done'))).not.toBe(LOADING));
  });
});

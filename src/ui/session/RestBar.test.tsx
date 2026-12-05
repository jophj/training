// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRestService } from '../../app/rest/restService';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { type RestTimerRow, restPhase } from '../../domain/session/restTimer';
import { App } from '../App';
import { loggingCopy } from '../copy/logging';
import { restCopy } from '../copy/rest';
import { sessionCopy } from '../copy/session';
import { type RestTimerState, useAlignedNow } from '../hooks/useRestTimer';
import { render } from '../test/render';
import { RestBar } from './RestBar';

const PRESS: Exercise = {
  id: 'test:press',
  name: 'Test Press',
  nameKey: 'test press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.delete('restTimer'),
        db.settings.clear(),
      ]);
    },
  );
}

async function seedSession(): Promise<void> {
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: Date.now() - 600_000,
    endedAt: null,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
}

async function seedSessionWithOneSet(loggedAt: number): Promise<SetEntry> {
  await seedSession();
  const set: SetEntry = {
    id: 'set0',
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index: 0,
    kind: 'normal',
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    loggedAt,
  };
  await db.sets.put(set);
  return set;
}

const NOW = new Date(2026, 11, 4, 18, 42).getTime();

function stateFor(row: RestTimerRow | null, now: number): RestTimerState {
  return { row, phase: restPhase(row, now), now };
}

function rowStartedAt(startedAt: number): RestTimerRow {
  return { sessionId: 'live', setId: 'set0', startedAt };
}

function Harness({ row }: { row: RestTimerRow }) {
  const now = useAlignedNow(row);
  return <RestBar state={stateFor(row, now)} />;
}

describe('Rest bar stopwatch (LOG-05)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders nothing when hidden', () => {
    const { container } = render(<RestBar state={stateFor(null, NOW)} />);
    expect(container.querySelector('section')).toBeNull();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('shows Rest and 0:00 at the start and has no controls', () => {
    render(<RestBar state={stateFor(rowStartedAt(NOW), NOW)} />);
    const region = screen.getByRole('region', { name: restCopy.region });

    expect(within(region).getByText(restCopy.label)).toBeTruthy();
    expect(within(region).getByRole('timer').textContent).toBe('0:00');
    expect(within(region).queryAllByRole('button')).toHaveLength(0);
  });

  it('counts on second boundaries aligned to the start', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW + 250);
    render(<Harness row={rowStartedAt(NOW)} />);
    expect(screen.getByRole('timer').textContent).toBe('0:00');

    act(() => {
      vi.advanceTimersByTime(749);
    });
    expect(screen.getByRole('timer').textContent).toBe('0:00');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('timer').textContent).toBe('0:01');
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByRole('timer').textContent).toBe('0:02');
  });

  it('is still shown and counting after 15 minutes', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    render(<Harness row={rowStartedAt(NOW)} />);

    act(() => {
      vi.advanceTimersByTime(900_000);
    });
    expect(screen.getByRole('timer').textContent).toBe('15:00');
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByRole('timer').textContent).toBe('15:01');
    expect(screen.getByRole('region', { name: restCopy.region })).toBeTruthy();
  });

  it('repaints at once on visibilitychange after the clock jumped without any tick', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    render(<Harness row={rowStartedAt(NOW)} />);
    expect(screen.getByRole('timer').textContent).toBe('0:00');

    vi.setSystemTime(NOW + 90_000);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByRole('timer').textContent).toBe('1:30');
  });

  it('shows 1:30 on a remount after a 90 s jump with no ticks', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    const first = render(<Harness row={rowStartedAt(NOW)} />);
    expect(screen.getByRole('timer').textContent).toBe('0:00');
    first.unmount();

    vi.setSystemTime(NOW + 90_000);
    render(<Harness row={rowStartedAt(NOW)} />);
    expect(screen.getByRole('timer').textContent).toBe('1:30');
  });
});

describe('Rest bar in the live session (LOG-05)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    // Only Date is frozen, so the stopwatch cannot gain a second from a slow test run.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTables();
  });

  async function logSet(n: number) {
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.card.logSet(n) }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('spinbutton', { name: loggingCopy.wheelNames.kg });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Log / }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  }

  it('renders no rest bar before a set is logged', async () => {
    await seedSession();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('logging a set shows 0:00 and the next logged set restarts it at 0:00', async () => {
    await seedSession();
    render(<App />);

    await logSet(1);
    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('0:00');

    vi.setSystemTime(NOW + 90_000);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(within(region).getByRole('timer').textContent).toBe('1:30');

    await logSet(2);
    await waitFor(() => expect(within(region).getByRole('timer').textContent).toBe('0:00'));
    expect((await db.meta.get('restTimer'))?.value).toEqual({
      sessionId: 'live',
      setId: (await db.sets.toArray()).at(-1)?.id,
      startedAt: NOW + 90_000,
    });
  });

  it('counts a row written by 0.3.0 (it also stores an end time) up from its start', async () => {
    await seedSessionWithOneSet(NOW - 150_000);
    await db.meta.put({
      key: 'restTimer',
      value: {
        sessionId: 'live',
        setId: 'set0',
        startedAt: NOW - 150_000,
        endsAt: NOW - 30_000,
      },
    });
    render(<App />);

    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('2:30');
    expect(within(region).queryAllByRole('button')).toHaveLength(0);
  });

  it('renders no bar for a timer row that belongs to another session', async () => {
    await seedSessionWithOneSet(NOW);
    await db.meta.put({
      key: 'restTimer',
      value: { sessionId: 'other', setId: 'x', startedAt: NOW },
    });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('renders no bar for a junk timer row', async () => {
    await seedSessionWithOneSet(NOW);
    await db.meta.put({ key: 'restTimer', value: { sessionId: 'live', startedAt: 'soon' } });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('reserves the bar: 16px under the scroller and --session-sticky-bottom while it shows', async () => {
    const set = await seedSessionWithOneSet(NOW);
    await appRestService.start(set);
    render(<App />);
    await screen.findByRole('region', { name: restCopy.region });
    const main = document.querySelector('main') as HTMLElement;
    const root = main.parentElement as HTMLElement;

    expect(root.style.getPropertyValue('--session-sticky-bottom')).toBe('16px');
    expect(getComputedStyle(main).paddingBottom).not.toContain('safe-area-inset-bottom');

    await appRestService.clear();
    await waitFor(() => expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull());
    expect(root.style.getPropertyValue('--session-sticky-bottom')).toBe('');
    expect(getComputedStyle(main).paddingBottom).toContain('safe-area-inset-bottom');
  });
});

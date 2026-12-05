// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRestService } from '../../app/rest/restService';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { type RestTimerRow, restPhase } from '../../domain/session/restTimer';
import { hapticRestEnd } from '../../platform/haptics';
import { App } from '../App';
import { restCopy } from '../copy/rest';
import { type RestTimerState, useAlignedNow } from '../hooks/useRestTimer';
import { render } from '../test/render';
import { RestBar } from './RestBar';

vi.mock('../../platform/haptics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/haptics')>()),
  hapticRestEnd: vi.fn(),
}));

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

async function seedSessionWithOneSet(loggedAt: number): Promise<SetEntry> {
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: loggedAt - 600_000,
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

describe('Rest bar (LOG-05)', () => {
  beforeEach(async () => {
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the rest countdown from the configured rest time after a set is logged', async () => {
    // Only Date is frozen, so the countdown cannot lose a second to a slow test run.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 4, 18, 42));
    const set = await seedSessionWithOneSet(Date.now());
    await appRestService.start(set);
    render(<App />);

    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('2:00');
    expect(within(region).getByText(restCopy.label)).toBeTruthy();
  });

  it('renders no rest bar when no rest was started', async () => {
    await seedSessionWithOneSet(Date.now());
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });
});

const NOW = new Date(2026, 11, 4, 18, 42).getTime();

function stateFor(row: RestTimerRow | null, now: number): RestTimerState {
  return { row, phase: restPhase(row, now), now };
}

function rowEndingAt(endsAt: number): RestTimerRow {
  return { sessionId: 'live', setId: 'set0', startedAt: endsAt - 120_000, endsAt };
}

function Harness({ row }: { row: RestTimerRow }) {
  const now = useAlignedNow(row);
  return <RestBar state={stateFor(row, now)} />;
}

describe('Rest bar controls and end state (LOG-05)', () => {
  beforeEach(() => {
    vi.mocked(hapticRestEnd).mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('offers -30s, +30s and Skip with their accessible names while running', () => {
    render(<RestBar state={stateFor(rowEndingAt(NOW + 120_000), NOW)} />);
    const region = screen.getByRole('region', { name: restCopy.region });

    expect(within(region).getByRole('button', { name: restCopy.shortenLabel }).textContent).toBe(
      restCopy.shorten,
    );
    expect(within(region).getByRole('button', { name: restCopy.lengthenLabel }).textContent).toBe(
      restCopy.lengthen,
    );
    expect(within(region).getByRole('button', { name: restCopy.skipLabel }).textContent).toBe(
      restCopy.skip,
    );
    expect(within(region).queryByRole('button', { name: restCopy.hideLabel })).toBeNull();
  });

  it('disables +30s with more than 9:30 left and enables it at 9:30', () => {
    const { rerender } = render(<RestBar state={stateFor(rowEndingAt(NOW + 580_000), NOW)} />);
    const lengthen = () => screen.getByRole('button', { name: restCopy.lengthenLabel });
    expect((lengthen() as HTMLButtonElement).disabled).toBe(true);

    rerender(<RestBar state={stateFor(rowEndingAt(NOW + 570_000), NOW)} />);
    expect((lengthen() as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows Rest over, a counting-up time and only Hide when the rest ends while visible', () => {
    const row = rowEndingAt(NOW + 60_000);
    const { rerender } = render(<RestBar state={stateFor(row, row.endsAt - 1000)} />);
    expect(screen.getByRole('timer').textContent).toBe('0:01');
    expect(hapticRestEnd).not.toHaveBeenCalled();

    rerender(<RestBar state={stateFor(row, row.endsAt)} />);
    expect(screen.getByText(restCopy.overLabel)).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('+0:00');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      restCopy.hide,
    ]);
    expect(screen.getByRole('button', { name: restCopy.hideLabel })).toBeTruthy();

    rerender(<RestBar state={stateFor(row, row.endsAt + 1000)} />);
    expect(screen.getByRole('timer').textContent).toBe('+0:01');
  });

  it('vibrates and announces once at the crossing, also across re-renders', () => {
    const row = rowEndingAt(NOW + 60_000);
    const { rerender } = render(<RestBar state={stateFor(row, row.endsAt - 1000)} />);
    rerender(<RestBar state={stateFor(row, row.endsAt)} />);
    rerender(<RestBar state={stateFor(row, row.endsAt + 1000)} />);
    rerender(<RestBar state={stateFor(row, row.endsAt + 1000)} />);

    expect(hapticRestEnd).toHaveBeenCalledTimes(1);
    const live = screen.getByRole('region', { name: restCopy.region }).querySelector('[aria-live]');
    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(live?.textContent).toBe(restCopy.ended);
  });

  it('is silent when the rest is found already over (a new bar, or a wake long after the end)', () => {
    const row = rowEndingAt(NOW);
    render(<RestBar state={stateFor(row, row.endsAt + 42_000)} />);
    expect(screen.getByRole('timer').textContent).toBe('+0:42');
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('is silent when the page was not visible at the crossing', () => {
    const row = rowEndingAt(NOW);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const { rerender } = render(<RestBar state={stateFor(row, row.endsAt - 1000)} />);
    rerender(<RestBar state={stateFor(row, row.endsAt)} />);
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('is silent when the end moved to now because of -30s (a different endsAt)', () => {
    const before = rowEndingAt(NOW + 20_000);
    const moved = { ...before, endsAt: NOW };
    const { rerender } = render(<RestBar state={stateFor(before, NOW)} />);
    rerender(<RestBar state={stateFor(moved, NOW)} />);
    expect(screen.getByText(restCopy.overLabel)).toBeTruthy();
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('shows the right remaining time on a remount after a 90 s jump with no ticks, silently', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    const row = rowEndingAt(NOW + 120_000);
    const first = render(<Harness row={row} />);
    expect(screen.getByRole('timer').textContent).toBe('2:00');
    first.unmount();

    vi.setSystemTime(NOW + 90_000);
    render(<Harness row={row} />);
    expect(screen.getByRole('timer').textContent).toBe('0:30');
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('repaints at once on visibilitychange after the clock jumped without any tick', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    render(<Harness row={rowEndingAt(NOW + 120_000)} />);
    expect(screen.getByRole('timer').textContent).toBe('2:00');

    vi.setSystemTime(NOW + 90_000);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByRole('timer').textContent).toBe('0:30');
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('counts on second boundaries, ends with one vibration and hides itself ten minutes later', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    render(<Harness row={rowEndingAt(NOW + 2_500)} />);
    expect(screen.getByRole('timer').textContent).toBe('0:03');

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole('timer').textContent).toBe('0:02');
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByRole('timer').textContent).toBe('+0:00');
    expect(hapticRestEnd).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(599_000);
    });
    expect(screen.getByRole('timer').textContent).toBe('+9:59');
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
    expect(hapticRestEnd).toHaveBeenCalledTimes(1);
  });
});

describe('Rest bar in the live session (LOG-05)', () => {
  beforeEach(async () => {
    vi.mocked(hapticRestEnd).mockClear();
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.exercises.put(PRESS);
    // Only Date is frozen, so the countdown cannot lose a second to a slow test run.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTables();
  });

  /** A session whose only set was logged `agoMs` ago, with the default 120 s rest. */
  async function startRest(agoMs: number) {
    const set = await seedSessionWithOneSet(NOW - agoMs);
    await appRestService.start(set);
  }

  it('-30s with 0:20 left ends the rest silently and shows Rest over', async () => {
    await startRest(100_000);
    render(<App />);
    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('0:20');

    fireEvent.click(within(region).getByRole('button', { name: restCopy.shortenLabel }));

    await waitFor(() => expect(within(region).getByText(restCopy.overLabel)).toBeTruthy());
    expect(within(region).getByRole('timer').textContent).toBe('+0:00');
    expect(hapticRestEnd).not.toHaveBeenCalled();
  });

  it('-30s with 90 s left leaves 60 s and +30s adds 30 s', async () => {
    await startRest(30_000);
    render(<App />);
    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('1:30');

    fireEvent.click(within(region).getByRole('button', { name: restCopy.shortenLabel }));
    await waitFor(() => expect(within(region).getByRole('timer').textContent).toBe('1:00'));

    fireEvent.click(within(region).getByRole('button', { name: restCopy.lengthenLabel }));
    await waitFor(() => expect(within(region).getByRole('timer').textContent).toBe('1:30'));
  });

  it('Skip removes the bar and clears the stored timer', async () => {
    await startRest(0);
    render(<App />);
    const region = await screen.findByRole('region', { name: restCopy.region });

    fireEvent.click(within(region).getByRole('button', { name: restCopy.skipLabel }));

    await waitFor(() => expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull());
    expect(await db.meta.get('restTimer')).toBeUndefined();
  });

  it('Hide removes the bar after the rest ended', async () => {
    await startRest(125_000);
    render(<App />);
    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(within(region).getByRole('timer').textContent).toBe('+0:05');
    expect(hapticRestEnd).not.toHaveBeenCalled();

    fireEvent.click(within(region).getByRole('button', { name: restCopy.hideLabel }));

    await waitFor(() => expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull());
  });

  it('renders no bar for a timer row that belongs to another session', async () => {
    await seedSessionWithOneSet(NOW);
    await db.meta.put({
      key: 'restTimer',
      value: { sessionId: 'other', setId: 'x', startedAt: NOW, endsAt: NOW + 120_000 },
    });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('renders no bar for a junk timer row', async () => {
    await seedSessionWithOneSet(NOW);
    await db.meta.put({ key: 'restTimer', value: { sessionId: 'live', endsAt: 'soon' } });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Test Press' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull();
  });

  it('reserves the bar: 16px under the scroller and --session-sticky-bottom while it shows', async () => {
    await startRest(0);
    render(<App />);
    await screen.findByRole('region', { name: restCopy.region });
    const main = document.querySelector('main') as HTMLElement;
    const root = main.parentElement as HTMLElement;

    expect(root.style.getPropertyValue('--session-sticky-bottom')).toBe('16px');
    expect(getComputedStyle(main).paddingBottom).not.toContain('safe-area-inset-bottom');

    fireEvent.click(screen.getByRole('button', { name: restCopy.skipLabel }));
    await waitFor(() => expect(screen.queryByRole('region', { name: restCopy.region })).toBeNull());
    expect(root.style.getPropertyValue('--session-sticky-bottom')).toBe('');
    expect(getComputedStyle(main).paddingBottom).toContain('safe-area-inset-bottom');
  });
});

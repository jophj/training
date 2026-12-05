// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Session, type SetEntry } from '../../db/schema';
import { DEFAULT_STATS_SETTINGS } from '../../db/settingsRepo';
import { loadStatsInput } from '../../db/statsRepo';
import { loadWindowStart, weekStart } from '../../domain/stats/weeks';
import { App } from '../App';
import { shellCopy } from '../copy/shell';
import { statsCopy } from '../copy/stats';
import { Stats } from '../screens/Stats';
import { render } from '../test/render';
import { readStatsScroll, resetStatsView, saveStatsScroll } from './viewState';

// The loader is the real one unless a case sets `override`, so a pending or failing query can be
// simulated while every other case reads the fake-indexeddb database.
const mocks = vi.hoisted(() => ({
  override: null as null | (() => Promise<unknown>),
  settingsOverride: null as null | (() => Promise<unknown>),
}));
vi.mock('../../db/settingsRepo', async (importActual) => {
  const actual = await importActual<typeof import('../../db/settingsRepo')>();
  return {
    ...actual,
    loadStatsSettings: (...args: Parameters<typeof actual.loadStatsSettings>) =>
      mocks.settingsOverride ? mocks.settingsOverride() : actual.loadStatsSettings(...args),
  };
});
vi.mock('../../db/statsRepo', async (importActual) => {
  const actual = await importActual<typeof import('../../db/statsRepo')>();
  return {
    ...actual,
    loadStatsInput: (...args: Parameters<typeof actual.loadStatsInput>) =>
      mocks.override ? mocks.override() : actual.loadStatsInput(...args),
  };
});

const EXERCISE_ID = 'test:stats-bench';

// The weekly bars' visually hidden table repeats every weekly figure, so a headline number is the
// match outside any table.
function outsideTables(elements: HTMLElement[]): HTMLElement[] {
  return elements.filter((element) => element.closest('table') === null);
}

function finished(id: string, localDate: string): Session {
  const [year = 2026, month = 1, day = 1] = localDate.split('-').map(Number);
  const startedAt = new Date(year, month - 1, day, 18, 0).getTime();
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 3_600_000,
    localDate,
    timezone: 'Europe/Rome',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
  };
}

function setRow(
  id: string,
  sessionId: string,
  index: number,
  weightKg: number,
  reps: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}:ex`,
    exerciseId: EXERCISE_ID,
    index,
    weightCentikg: weightKg * 100,
    reps,
    rirHalves: 2,
    kind,
    loggedAt: index,
  };
}

async function clearTrainingRows() {
  await db.transaction(
    'rw',
    [db.sessions, db.sets, db.exercises, db.sessionExercises],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sets.clear(),
        db.sessionExercises.clear(),
        db.exercises.delete(EXERCISE_ID),
      ]);
    },
  );
}

describe('Stats screen', () => {
  beforeEach(async () => {
    mocks.override = null;
    mocks.settingsOverride = null;
    resetStatsView();
    window.location.hash = '#/stats';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearTrainingRows();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  });

  afterEach(async () => {
    cleanup();
    mocks.override = null;
    mocks.settingsOverride = null;
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTrainingRows();
  });

  it('shows this week against the mean of the complete weeks and updates when a set is deleted', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.bulkPut([
      finished('s1', '2026-11-23'),
      finished('s2', '2026-11-30'),
      finished('s3', '2026-12-07'),
      { ...finished('s4', '2026-12-09'), status: 'active', endedAt: null },
    ]);
    await db.sets.bulkPut([
      setRow('a1', 's1', 0, 100, 10),
      setRow('b1', 's2', 0, 100, 10),
      setRow('b2', 's2', 1, 100, 10),
      setRow('c1', 's3', 0, 100, 8),
      setRow('c2', 's3', 1, 100, 8),
      setRow('cw', 's3', 2, 40, 10, 'warmup'),
      setRow('d1', 's4', 0, 200, 10),
    ]);

    render(<Stats />);

    await waitFor(() => expect(outsideTables(screen.queryAllByText('1,600'))).toHaveLength(1));
    expect(screen.getByText('+7%')).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('12w').trim())).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.readoutAvg(2, '1,500'))).toBeTruthy();

    await db.sets.delete('c2');

    await waitFor(() => expect(outsideTables(screen.queryAllByText('800'))).toHaveLength(1));
    expect(screen.getByText('−47%')).toBeTruthy();
  });

  it('switches the range to 4w and keeps the choice across tabs', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.bulkPut([
      finished('s0', '2026-10-26'),
      finished('s1', '2026-11-23'),
      finished('s2', '2026-11-30'),
      finished('s3', '2026-12-07'),
    ]);
    await db.sets.bulkPut([
      setRow('z1', 's0', 0, 100, 5),
      setRow('a1', 's1', 0, 100, 10),
      setRow('b1', 's2', 0, 100, 10),
      setRow('b2', 's2', 1, 100, 10),
      setRow('c1', 's3', 0, 100, 8),
    ]);

    render(<App />);

    expect(await screen.findByText(statsCopy.weeklyVolume.readoutAvg(6, '583'))).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('12w').trim())).toBeTruthy();
    const group = screen.getByRole('radiogroup', { name: statsCopy.range.group });
    expect(
      (within(group).getByRole('radio', { name: statsCopy.range.long['12w'] }) as HTMLInputElement)
        .checked,
    ).toBe(true);

    fireEvent.click(within(group).getByRole('radio', { name: statsCopy.range.long['4w'] }));

    expect(await screen.findByText(statsCopy.weeklyVolume.readoutAvg(3, '1,000'))).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('4w').trim())).toBeTruthy();
    expect(window.location.hash).toBe('#/stats');

    fireEvent.click(
      within(screen.getByRole('navigation')).getByRole('link', { name: shellCopy.nav.train }),
    );
    await waitFor(() => expect(screen.queryByRole('radiogroup')).toBeNull());
    fireEvent.click(
      within(screen.getByRole('navigation')).getByRole('link', { name: shellCopy.nav.stats }),
    );

    const again = await screen.findByRole('radiogroup', { name: statsCopy.range.group });
    expect(
      (within(again).getByRole('radio', { name: statsCopy.range.long['4w'] }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(await screen.findByText(statsCopy.weeklyVolume.readoutAvg(3, '1,000'))).toBeTruthy();
  });

  it('keeps the previous figures on screen while the next range loads, then shows the new ones', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.bulkPut([
      finished('s0', '2026-10-26'),
      finished('s1', '2026-11-23'),
      finished('s2', '2026-11-30'),
      finished('s3', '2026-12-07'),
    ]);
    await db.sets.bulkPut([
      setRow('z1', 's0', 0, 100, 5),
      setRow('a1', 's1', 0, 100, 10),
      setRow('b1', 's2', 0, 100, 10),
      setRow('b2', 's2', 1, 100, 10),
      setRow('c1', 's3', 0, 100, 8),
      setRow('c2', 's3', 1, 100, 8),
    ]);
    const fourWeeks = await loadStatsInput(db, loadWindowStart(weekStart('2026-12-09'), '4w'));

    render(<Stats />);
    expect(await screen.findByText(statsCopy.weeklyVolume.readoutAvg(6, '583'))).toBeTruthy();

    let release: () => void = () => {};
    let requested = false;
    mocks.override = () =>
      new Promise((resolve) => {
        requested = true;
        release = () => resolve(fourWeeks);
      });
    fireEvent.click(screen.getByRole('radio', { name: statsCopy.range.long['4w'] }));

    await waitFor(() =>
      expect(
        (screen.getByRole('radio', { name: statsCopy.range.long['4w'] }) as HTMLInputElement)
          .checked,
      ).toBe(true),
    );
    await waitFor(() => expect(requested).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(outsideTables(screen.getAllByText('1,600'))).toHaveLength(1);
    expect(screen.getByText(statsCopy.weeklyVolume.readoutAvg(6, '583'))).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('12w').trim())).toBeTruthy();
    expect(screen.queryByText(statsCopy.noSessionsInRange)).toBeNull();

    release();

    expect(await screen.findByText(statsCopy.weeklyVolume.readoutAvg(3, '1,000'))).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.vsAvg('4w').trim())).toBeTruthy();
    expect(outsideTables(screen.getAllByText('1,600'))).toHaveLength(1);
  });

  it('restores the saved scroll position once the data has rendered', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.put(finished('s3', '2026-12-07'));
    await db.sets.put(setRow('c1', 's3', 0, 100, 8));
    saveStatsScroll(300);

    const { container } = render(
      <main>
        <Stats />
      </main>,
    );
    const main = container.querySelector('main');

    expect(await screen.findByText(statsCopy.weeklyVolume.title)).toBeTruthy();
    expect(main?.scrollTop).toBe(300);
  });

  it('keeps the saved scroll position for the cards when the settings answer after the stats', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.put(finished('s3', '2026-12-07'));
    await db.sets.put(setRow('c1', 's3', 0, 100, 8));
    saveStatsScroll(300);

    // Hold the settings read back so the stats answer lands first, with no card on screen yet.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    mocks.settingsOverride = async () => {
      await gate;
      return DEFAULT_STATS_SETTINGS;
    };

    // happy-dom does not clamp scrollTop, so record each write and whether the cards were there.
    const writes: { top: number; cardsShown: boolean }[] = [];
    Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set(top: number) {
        writes.push({
          top,
          cardsShown: screen.queryByText(statsCopy.weeklyVolume.title) !== null,
        });
      },
    });
    try {
      render(
        <main>
          <Stats />
        </main>,
      );
      await waitFor(() => expect(screen.queryByText(shellCopy.stats.empty)).toBeNull());
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByText(statsCopy.weeklyVolume.title)).toBeNull();

      release();
      expect(await screen.findByText(statsCopy.weeklyVolume.title)).toBeTruthy();
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTop');
    }

    expect(writes).toEqual([{ top: 300, cardsShown: true }]);
  });

  it('remembers the scroll offset the user scrolled to', async () => {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
    await db.sessions.put(finished('s3', '2026-12-07'));
    await db.sets.put(setRow('c1', 's3', 0, 100, 8));

    const { container, unmount } = render(
      <main>
        <Stats />
      </main>,
    );
    const main = container.querySelector('main') as HTMLElement;
    await screen.findByText(statsCopy.weeklyVolume.title);
    main.scrollTop = 120;
    fireEvent.scroll(main);
    unmount();

    expect(readStatsScroll()).toBe(120);
  });

  async function seedExercise() {
    await db.exercises.put({
      id: EXERCISE_ID,
      name: 'E Bench',
      nameKey: 'e bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      loadType: 'external',
      source: 'custom',
      sourceId: null,
      datasetVersion: null,
      archivedAt: null,
    });
  }

  it('shows only the empty line for an empty database, with no card', async () => {
    render(<App />);

    await screen.findByText(shellCopy.stats.empty);
    const main = screen.getByRole('main');
    expect(within(main).getAllByText(shellCopy.stats.empty)).toHaveLength(1);
    expect(main.querySelectorAll('section')).toHaveLength(1);
    expect(screen.queryByText(statsCopy.weeklyVolume.title)).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('renders nothing below the header before the first live answer', async () => {
    mocks.override = () => new Promise(() => {});

    render(<Stats />);

    expect(screen.getByRole('heading', { level: 1, name: shellCopy.stats.title })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(shellCopy.stats.empty)).toBeNull();
    expect(screen.queryByText(statsCopy.error)).toBeNull();
    expect(document.querySelectorAll('section')).toHaveLength(0);
  });

  it('shows the error line and no card when the loader rejects', async () => {
    mocks.override = () => Promise.reject(new Error('read failed'));

    render(<Stats />);

    expect(await screen.findByText(statsCopy.error)).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: statsCopy.range.group })).toBeTruthy();
    expect(screen.queryByText(statsCopy.weeklyVolume.title)).toBeNull();
    expect(screen.queryByText(shellCopy.stats.empty)).toBeNull();
  });

  it('keeps showing the empty line when the only session is still active', async () => {
    await seedExercise();
    await db.sessions.put({ ...finished('act', '2026-12-09'), status: 'active', endedAt: null });
    await db.sets.put(setRow('act-0', 'act', 0, 200, 10));

    render(<Stats />);

    expect(await screen.findByText(shellCopy.stats.empty)).toBeTruthy();
    expect(screen.queryByText(statsCopy.weeklyVolume.title)).toBeNull();
  });

  it('shows the header and the empty-range line when every session is before the range', async () => {
    await seedExercise();
    await db.sessions.put(finished('old', '2026-07-20'));
    await db.sets.put(setRow('old-0', 'old', 0, 100, 10));

    render(<Stats />);

    expect(await screen.findByRole('heading', { name: statsCopy.weeklyVolume.title })).toBeTruthy();
    // Each card states its own empty range; the weekly volume card is the one asserted here.
    const weekly = screen.getByRole('region', { name: statsCopy.weeklyVolume.title });
    expect(within(weekly).getByText(statsCopy.noSessionsInRange)).toBeTruthy();
    expect(screen.queryByText(shellCopy.stats.empty)).toBeNull();
    expect(screen.queryByText(statsCopy.weeklyVolume.thisWeekSoFar)).toBeNull();
  });

  it('reads the change as a dash and states there is no complete week in the first week', async () => {
    await seedExercise();
    await db.sessions.put(finished('first', '2026-12-07'));
    await db.sets.put(setRow('first-0', 'first', 0, 100, 8));

    render(<Stats />);

    await waitFor(() => expect(outsideTables(screen.queryAllByText('800'))).toHaveLength(1));
    // The e1RM row of the single session also reads a dash for its change.
    const weekly = screen.getByRole('region', { name: statsCopy.weeklyVolume.title });
    expect(within(weekly).getByText('\u2014')).toBeTruthy();
    expect(within(weekly).getByText(statsCopy.noCompleteWeek)).toBeTruthy();
    expect(screen.getByText(statsCopy.weeklyVolume.changeNone)).toBeTruthy();
  });
});

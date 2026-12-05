// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { e1rmTenths, formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { stateForNavigation } from '../../platform/inAppHistory';
import { App } from '../App';
import { exerciseHistoryCopy } from '../copy/exerciseHistory';
import { historyCopy } from '../copy/history';
import { render } from '../test/render';
import { exerciseHistoryPath } from './routes';

// Only the pending and rejecting cases replace the loader; every other case reads the real one.
const loader = vi.hoisted(() => ({ override: null as null | (() => Promise<unknown>) }));
vi.mock('../../db/exerciseHistoryRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../db/exerciseHistoryRepo')>();
  return {
    ...actual,
    loadExerciseHistory: (...args: Parameters<typeof actual.loadExerciseHistory>) =>
      loader.override ? loader.override() : actual.loadExerciseHistory(...args),
  };
});

const BENCH: Exercise = {
  id: 'test:bench',
  name: 'E Bench',
  nameKey: 'e bench',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

const MINUTE = 60_000;

function session(id: string, localDate: string, startedAt: number, patch: Partial<Session> = {}) {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt,
    endedAt: startedAt + 20 * MINUTE,
    localDate,
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  } satisfies Session;
}

function entry(
  sessionId: string,
  index: number,
  values: { weightCentikg: number; reps: number; rirHalves: number; kind?: SetEntry['kind'] },
  loggedAt: number,
  exerciseId = BENCH.id,
): SetEntry {
  return {
    id: `${sessionId}-s${index}`,
    sessionId,
    sessionExerciseId: `${sessionId}-${exerciseId}`,
    exerciseId,
    index,
    kind: 'normal',
    loggedAt,
    ...values,
  };
}

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates, db.bodyweights],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.templates.clear(),
        db.bodyweights.clear(),
      ]);
    },
  );
}

const NOV30 = Date.UTC(2026, 10, 30, 18, 0);
const DEC3 = Date.UTC(2026, 11, 3, 18, 0);

/** Push 30 Nov (80 × 8 RIR 2, 80 × 8 RIR 1) and Push 3 Dec (a warm-up, then 82.5 × 6 RIR 1). */
async function seedTwoSessions() {
  await db.sessions.bulkPut([
    session('push-nov', '2026-11-30', NOV30),
    session('push-dec', '2026-12-03', DEC3),
  ]);
  await db.sets.bulkPut([
    entry('push-nov', 0, { weightCentikg: 8000, reps: 8, rirHalves: 4 }, NOV30 + 5 * MINUTE),
    entry('push-nov', 1, { weightCentikg: 8000, reps: 8, rirHalves: 2 }, NOV30 + 10 * MINUTE),
    entry(
      'push-dec',
      0,
      { weightCentikg: 4000, reps: 10, rirHalves: 6, kind: 'warmup' },
      DEC3 + 3 * MINUTE,
    ),
    entry('push-dec', 1, { weightCentikg: 8250, reps: 6, rirHalves: 2 }, DEC3 + 8 * MINUTE),
  ]);
}

function open(id: string) {
  window.location.hash = `#${exerciseHistoryPath(id)}`;
  render(<App />);
}

describe('Exercise history page (HIST-03)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
    await bootDatabase(db, () => new Date(2026, 11, 5, 12, 0).getTime());
    await db.exercises.put(BENCH);
  });

  afterEach(async () => {
    cleanup();
    loader.override = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearTables();
  });

  it('lists the finished sessions newest first with every set and a link into History', async () => {
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    expect(screen.getByText('Barbell · Chest')).toBeTruthy();
    expect(screen.getByText('2 sessions')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();

    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);

    const first = within(cards[0] as HTMLElement);
    expect(first.getByText('Thu 3 Dec')).toBeTruthy();
    expect(first.getByText('Push')).toBeTruthy();
    // 82.5 × 6; the warm-up adds nothing.
    expect(first.getByText('495 kg')).toBeTruthy();
    expect(first.getByRole('img', { name: 'Warm-up' }).textContent).toBe('W');
    const link = first.getByRole('link', { name: 'Open session Thu 3 Dec, Push' });
    expect(link.getAttribute('href')?.endsWith('#/history/push-dec')).toBe(true);

    const second = within(cards[1] as HTMLElement);
    expect(second.getByText('Mon 30 Nov')).toBeTruthy();
    expect(second.getByText('1,280 kg')).toBeTruthy();
    expect(second.getAllByText('80')).toHaveLength(2);
  });

  it('shows 20 sessions first, adds 20 per tap and keeps focus on Show more sessions', async () => {
    const sessions: Session[] = [];
    const sets: SetEntry[] = [];
    for (let day = 0; day < 45; day += 1) {
      const startedAt = Date.UTC(2026, 0, 1, 18, 0) + day * 24 * 60 * MINUTE;
      const id = `bulk-${String(day).padStart(2, '0')}`;
      sessions.push(session(id, '2026-01-01', startedAt));
      sets.push(entry(id, 0, { weightCentikg: 6000, reps: 5, rirHalves: 2 }, startedAt + MINUTE));
    }
    await db.sessions.bulkPut(sessions);
    await db.sets.bulkPut(sets);
    open(BENCH.id);

    expect(await screen.findByText('45 sessions')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(20);

    const more = screen.getByRole('button', { name: historyCopy.list.showMore });
    more.focus();
    fireEvent.click(more);
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(40));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: historyCopy.list.showMore }),
    );

    fireEvent.click(screen.getByRole('button', { name: historyCopy.list.showMore }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(45));
    expect(screen.queryByRole('button', { name: historyCopy.list.showMore })).toBeNull();
  });

  it('shows the empty line and no Sessions heading when only an active session has the exercise', async () => {
    await db.sessions.put(session('live', '2026-12-05', DEC3, { status: 'active', endedAt: null }));
    await db.sets.put(entry('live', 0, { weightCentikg: 8000, reps: 5, rirHalves: 2 }, DEC3));
    open(BENCH.id);

    expect(await screen.findByText(exerciseHistoryCopy.empty)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: exerciseHistoryCopy.sessions.heading }),
    ).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('shows the not-found state for an unknown id and Back to Stats replaces the location', async () => {
    window.location.hash = '#/exercises/does-not-exist';
    render(<App />);

    expect(await screen.findByText(exerciseHistoryCopy.notFound)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    const lengthBefore = window.history.length;
    fireEvent.click(screen.getByRole('button', { name: exerciseHistoryCopy.backToStats }));

    await waitFor(() => expect(window.location.hash).toBe('#/stats'));
    expect(window.history.length).toBe(lengthBefore);
  });

  it('shows Unknown exercise with no meta and the sessions when the row was deleted', async () => {
    await db.exercises.delete(BENCH.id);
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByRole('heading', { name: 'Unknown exercise', level: 1 })).toBeTruthy();
    expect(screen.queryByText(/Barbell/)).toBeNull();
    expect(screen.queryByText(exerciseHistoryCopy.notFound)).toBeNull();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('opens an archived exercise like any other', async () => {
    await db.exercises.put({ ...BENCH, archivedAt: Date.UTC(2026, 10, 1) });
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByRole('heading', { name: 'E Bench', level: 1 })).toBeTruthy();
    expect(screen.getByText('Barbell · Chest')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('round-trips an id with a colon through the link', async () => {
    const bundled: Exercise = {
      ...BENCH,
      id: 'bundled:Barbell_Bench_Press_-_Medium_Grip',
      name: 'Barbell Bench Press',
      nameKey: 'barbell bench press',
      source: 'bundled',
    };
    await db.exercises.put(bundled);
    await db.sessions.put(session('b1', '2026-12-03', DEC3));
    await db.sets.put(
      entry('b1', 0, { weightCentikg: 8000, reps: 5, rirHalves: 2 }, DEC3 + MINUTE, bundled.id),
    );
    window.location.hash = '#/exercises/bundled%3ABarbell_Bench_Press_-_Medium_Grip';
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Barbell Bench Press' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('shows the not-found state for a malformed escape instead of throwing', async () => {
    window.location.hash = '#/exercises/%E0%A4%A';
    render(<App />);

    expect(await screen.findByText(exerciseHistoryCopy.notFound)).toBeTruthy();
  });

  it('shows the error line when the loader rejects', async () => {
    loader.override = () => Promise.reject(new Error('blocked'));
    open(BENCH.id);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(exerciseHistoryCopy.error);
    expect(screen.getByRole('button', { name: exerciseHistoryCopy.back })).toBeTruthy();
  });

  it('shows only the header while the first answer is pending', async () => {
    loader.override = () => new Promise(() => {});
    open(BENCH.id);

    expect(await screen.findByRole('button', { name: exerciseHistoryCopy.back })).toBeTruthy();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByText(exerciseHistoryCopy.notFound)).toBeNull();
    expect(screen.queryByText(exerciseHistoryCopy.empty)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reads the meta of a bodyweight exercise without a second Bodyweight', async () => {
    await db.exercises.put({ ...BENCH, equipment: 'body only', loadType: 'bodyweight' });
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByText('Bodyweight · Chest')).toBeTruthy();
  });

  it('adds Bodyweight to the meta of a bodyweight lift on other equipment', async () => {
    await db.exercises.put({ ...BENCH, equipment: 'dumbbell', loadType: 'bodyweight' });
    await seedTwoSessions();
    open(BENCH.id);

    expect(await screen.findByText('Dumbbell · Chest · Bodyweight')).toBeTruthy();
  });

  it('counts bodyweight plus added load into the card volume and shows BW loads', async () => {
    await db.exercises.put({ ...BENCH, equipment: 'body only', loadType: 'bodyweight' });
    await db.bodyweights.put({
      id: 'bw',
      measuredAt: Date.UTC(2026, 10, 1, 8),
      weightCentikg: 8000,
    });
    await db.sessions.put(session('bw1', '2026-12-03', DEC3));
    await db.sets.bulkPut([
      entry('bw1', 0, { weightCentikg: 0, reps: 8, rirHalves: 2 }, DEC3 + MINUTE),
      entry('bw1', 1, { weightCentikg: 1000, reps: 10, rirHalves: 2 }, DEC3 + 2 * MINUTE),
    ]);
    open(BENCH.id);

    const card = within(await screen.findByRole('article'));
    expect(card.getByText('BW')).toBeTruthy();
    expect(card.getByText('BW+10')).toBeTruthy();
    // 80 x 8 + 90 x 10 = 1,540 kg
    expect(card.getByText('1,540 kg')).toBeTruthy();
  });

  describe('Back', () => {
    function setHistoryLength(length: number) {
      Object.defineProperty(window.history, 'length', { configurable: true, get: () => length });
    }

    afterEach(() => {
      Reflect.deleteProperty(window.history, 'length');
    });

    it('replaces the location with #/stats when no in-app entry is behind it', async () => {
      await seedTwoSessions();
      open(BENCH.id);
      await screen.findByRole('heading', { name: 'E Bench', level: 1 });
      setHistoryLength(1);
      const back = vi.spyOn(window.history, 'back');

      fireEvent.click(screen.getByRole('button', { name: exerciseHistoryCopy.back }));

      await waitFor(() => expect(window.location.hash).toBe('#/stats'));
      expect(back).not.toHaveBeenCalled();
    });

    it('does not trust window.history.length on a deep link and stays inside the app', async () => {
      await seedTwoSessions();
      open(BENCH.id);
      await screen.findByRole('heading', { name: 'E Bench', level: 1 });
      // A deep link or reload: other pages sit behind the app, but no entry carries an in-app depth.
      setHistoryLength(5);
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});

      fireEvent.click(screen.getByRole('button', { name: exerciseHistoryCopy.back }));

      await waitFor(() => expect(window.location.hash).toBe('#/stats'));
      expect(back).not.toHaveBeenCalled();
    });

    it('goes back to the opener when an in-app entry is behind it', async () => {
      await seedTwoSessions();
      open(BENCH.id);
      await screen.findByRole('heading', { name: 'E Bench', level: 1 });
      window.history.replaceState(stateForNavigation(false), '');
      const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});

      fireEvent.click(screen.getByRole('button', { name: exerciseHistoryCopy.back }));

      expect(back).toHaveBeenCalledTimes(1);
      expect(window.location.hash).toBe(`#${exerciseHistoryPath(BENCH.id)}`);
    });
  });

  it('shows an edit made in History at once through the live query', async () => {
    await seedTwoSessions();
    open(BENCH.id);
    const cards = await screen.findAllByRole('article');
    expect(within(cards[0] as HTMLElement).getByText('495 kg')).toBeTruthy();

    await db.sets.update('push-dec-s1', { reps: 8 });

    // 82.5 x 8 = 660 kg
    expect(await screen.findByText('660 kg')).toBeTruthy();
  });
  describe('e1RM trend and best sets', () => {
    it('shows the latest e1RM, the change since the first session and the heaviest set', async () => {
      await seedTwoSessions();
      open(BENCH.id);

      expect(
        await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title }),
      ).toBeTruthy();
      const card = within(screen.getByRole('region', { name: exerciseHistoryCopy.e1rm.title }));
      expect(card.getByText('Latest · Thu 3 Dec')).toBeTruthy();
      // Latest: 82.5 x 6, RIR 1. First: 80 x 8 at RIR 2, the better of that session's two sets.
      const latest = e1rmTenths(8250, 6, 2);
      const first = e1rmTenths(8000, 8, 4);
      const headline = card.getAllByText(formatTenths(latest)).find((node) => node.tagName === 'P');
      expect(headline).toBeTruthy();
      expect(
        card.getByText(
          (_, node) =>
            node?.tagName === 'P' &&
            node.textContent === `${formatDeltaTenths(latest, first)} since Mon 30 Nov`,
        ),
      ).toBeTruthy();

      const best = within(screen.getByRole('region', { name: exerciseHistoryCopy.best.title }));
      expect(best.getByText(exerciseHistoryCopy.best.heaviest)).toBeTruthy();
      expect(best.getByText('82.5 × 6 · RIR 1')).toBeTruthy();
    });

    function trendCard() {
      return within(screen.getByRole('region', { name: exerciseHistoryCopy.e1rm.title }));
    }

    function bestCard() {
      return within(screen.getByRole('region', { name: exerciseHistoryCopy.best.title }));
    }

    /** `count` finished sessions, one per day from 1 Jan 2026, each with one 60 x 5 RIR 1 set. */
    async function seedDaily(count: number) {
      const sessions: Session[] = [];
      const sets: SetEntry[] = [];
      for (let day = 0; day < count; day += 1) {
        const startedAt = Date.UTC(2026, 0, 1 + day, 18, 0);
        const id = `daily-${String(day).padStart(2, '0')}`;
        const localDate = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
        sessions.push(session(id, localDate, startedAt));
        sets.push(
          entry(
            id,
            0,
            { weightCentikg: 6000 + day * 50, reps: 5, rirHalves: 2 },
            startedAt + MINUTE,
          ),
        );
      }
      await db.sessions.bulkPut(sessions);
      await db.sets.bulkPut(sets);
    }

    it('keeps the title and caption with one line when no set is within 10 effective reps', async () => {
      await db.sessions.put(session('high', '2026-12-03', DEC3));
      await db.sets.put(
        entry('high', 0, { weightCentikg: 4000, reps: 12, rirHalves: 0 }, DEC3 + MINUTE),
      );
      open(BENCH.id);

      expect(
        await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title }),
      ).toBeTruthy();
      const card = trendCard();
      expect(card.getByText(exerciseHistoryCopy.e1rm.caption)).toBeTruthy();
      expect(card.getByText(exerciseHistoryCopy.e1rm.empty)).toBeTruthy();
      expect(screen.queryByRole('img')).toBeNull();
      expect(screen.queryByText(exerciseHistoryCopy.e1rm.info)).toBeNull();

      const best = bestCard();
      expect(best.queryByText(exerciseHistoryCopy.best.bestE1rm)).toBeNull();
      expect(best.getByText(exerciseHistoryCopy.best.heaviest)).toBeTruthy();
      expect(best.getByText('40 × 12 · RIR 0')).toBeTruthy();
      expect(best.getByText(exerciseHistoryCopy.best.bestVolume)).toBeTruthy();
      // 40 x 12 = 480 kg
      expect(best.getByText('480 kg')).toBeTruthy();
    });

    it('reads 1 session in place of the change line and draws one dot', async () => {
      await db.sessions.put(session('one', '2026-12-03', DEC3));
      await db.sets.put(
        entry('one', 0, { weightCentikg: 8000, reps: 5, rirHalves: 2 }, DEC3 + MINUTE),
      );
      open(BENCH.id);

      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      const card = trendCard();
      expect(card.getByText(exerciseHistoryCopy.e1rm.oneSession)).toBeTruthy();
      expect(card.queryByText(/since/)).toBeNull();
      const chart = card.getByRole('img');
      expect(chart.querySelectorAll('circle')).toHaveLength(1);
    });

    it('draws a dot on every point up to 26 and only on the latest above that', async () => {
      await seedDaily(20);
      open(BENCH.id);
      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      expect(trendCard().getByRole('img').querySelectorAll('circle')).toHaveLength(20);

      cleanup();
      await clearTables();
      await db.exercises.put(BENCH);
      await seedDaily(30);
      open(BENCH.id);
      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      expect(trendCard().getByRole('img').querySelectorAll('circle')).toHaveLength(1);
    });

    it('names the chart with the sessions, dates and latest value and lists every point in a table', async () => {
      await seedTwoSessions();
      open(BENCH.id);

      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      const latest = formatTenths(e1rmTenths(8250, 6, 2));
      const chart = trendCard().getByRole('img', {
        name: `e1RM per session, 2 sessions from Mon 30 Nov to Thu 3 Dec, latest ${latest} kg.`,
      });
      expect(chart).toBeTruthy();

      const table = trendCard().getByRole('table', { name: exerciseHistoryCopy.e1rm.tableCaption });
      expect(
        within(table)
          .getAllByRole('columnheader')
          .map((cell) => cell.textContent),
      ).toEqual(['Date', 'kg']);
      const rows = within(table).getAllByRole('row').slice(1);
      expect(rows.map((row) => row.textContent)).toEqual([
        `Mon 30 Nov${formatTenths(e1rmTenths(8000, 8, 4))}`,
        `Thu 3 Dec${latest}`,
      ]);
    });

    it('shows the info line under the chart', async () => {
      await seedTwoSessions();
      open(BENCH.id);

      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      expect(trendCard().getByText(exerciseHistoryCopy.e1rm.info)).toBeTruthy();
    });

    it('reads a bodyweight lift as BW+load in the heaviest set', async () => {
      await db.exercises.put({ ...BENCH, equipment: 'body only', loadType: 'bodyweight' });
      await db.bodyweights.put({
        id: 'bw',
        measuredAt: Date.UTC(2026, 10, 1, 8),
        weightCentikg: 8000,
      });
      await db.sessions.put(session('bw1', '2026-12-03', DEC3));
      await db.sets.put(
        entry('bw1', 0, { weightCentikg: 1000, reps: 8, rirHalves: 2 }, DEC3 + MINUTE),
      );
      open(BENCH.id);

      await screen.findByRole('heading', { name: exerciseHistoryCopy.best.title });
      const best = bestCard();
      expect(best.getByText('BW+10 × 8 · RIR 1')).toBeTruthy();
      // (80 + 10) kg for 8 reps at RIR 1: 9 effective reps.
      expect(trendCard().getAllByText(formatTenths(e1rmTenths(9000, 8, 2))).length).toBeGreaterThan(
        0,
      );
    });

    it('follows an edit of the latest set and the deletion of the latest session without a reload', async () => {
      await seedTwoSessions();
      open(BENCH.id);
      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      expect(trendCard().getByText('Latest · Thu 3 Dec')).toBeTruthy();

      await db.sets.update('push-dec-s1', { reps: 8 });
      const edited = formatTenths(e1rmTenths(8250, 8, 2));
      await waitFor(() =>
        expect(
          trendCard()
            .getAllByText(edited)
            .some((node) => node.tagName === 'P'),
        ).toBe(true),
      );

      await db.sessions.delete('push-dec');
      expect(
        await within(
          await screen.findByRole('region', { name: exerciseHistoryCopy.e1rm.title }),
        ).findByText('Latest · Mon 30 Nov'),
      ).toBeTruthy();
      expect(trendCard().getByText(exerciseHistoryCopy.e1rm.oneSession)).toBeTruthy();
    });

    it('marks a new best with nothing but the number', async () => {
      await seedTwoSessions();
      open(BENCH.id);

      await screen.findByRole('heading', { name: exerciseHistoryCopy.e1rm.title });
      const text =
        screen.getByRole('region', { name: exerciseHistoryCopy.e1rm.title }).textContent ?? '';
      expect(text).not.toMatch(/record|best|pr\b|new/i);
    });
  });
});

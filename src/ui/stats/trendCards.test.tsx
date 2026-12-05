// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { e1rmTenths, formatDeltaTenths, formatTenths } from '../../domain/stats/e1rm';
import { App } from '../App';
import { statsCopy } from '../copy/stats';
import { Stats } from '../screens/Stats';
import { render } from '../test/render';
import { exerciseHistoryPath } from './routes';
import { resetStatsView } from './viewState';

const BENCH_ID = 'test:trend-bench';
const SQUAT_ID = 'test:trend-squat';

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle: 'chest',
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
}

// The charts' visually hidden tables repeat every value, so a figure on the card is the match
// outside any table.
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
  exerciseId: string,
  index: number,
  weightKg: number,
  reps: number,
  rirHalves: number,
  kind: SetEntry['kind'] = 'normal',
): SetEntry {
  return {
    id,
    sessionId,
    sessionExerciseId: `${sessionId}:${exerciseId}`,
    exerciseId,
    index,
    weightCentikg: weightKg * 100,
    reps,
    rirHalves,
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
        db.exercises.where('id').startsWith('test:trend-').delete(),
      ]);
    },
  );
}

describe('Stats trend cards', () => {
  beforeEach(async () => {
    resetStatsView();
    window.location.hash = '#/stats';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearTrainingRows();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearTrainingRows();
  });

  describe('Estimated 1RM card', () => {
    async function seedLifts() {
      await db.exercises.bulkPut([exercise(BENCH_ID, 'E Bench'), exercise(SQUAT_ID, 'E Squat')]);
      await db.sessions.bulkPut([
        finished('s1', '2026-11-23'),
        finished('s2', '2026-11-30'),
        finished('s3', '2026-12-07'),
      ]);
      await db.sets.bulkPut([
        setRow('b1', 's1', BENCH_ID, 0, 100, 8, 2),
        setRow('b2', 's2', BENCH_ID, 0, 110, 6, 2),
        setRow('b3', 's3', BENCH_ID, 0, 105, 6, 2),
        setRow('q3', 's3', SQUAT_ID, 1, 140, 5, 0),
      ]);
    }

    it('lists each lift with its latest e1RM, best set and change, and opens its history', async () => {
      await seedLifts();

      render(<App />);

      const benchLink = await screen.findByRole('link', { name: 'Open E Bench history' });
      const squatLink = screen.getByRole('link', { name: 'Open E Squat history' });
      const links = screen.getAllByRole('link', { name: /^Open .* history$/ });
      expect(links).toEqual([benchLink, squatLink]);

      const latest = e1rmTenths(10500, 6, 2);
      const first = e1rmTenths(10000, 8, 2);
      expect(within(benchLink).getByText(formatTenths(latest))).toBeTruthy();
      expect(within(benchLink).getByText('best: 110 × 6 · RIR 1')).toBeTruthy();
      expect(within(benchLink).getByText(formatDeltaTenths(latest, first))).toBeTruthy();
      expect(formatDeltaTenths(latest, first)).toBe('−0.5');
      const sparkline = within(benchLink).getByRole('img');
      expect(sparkline.getAttribute('aria-label')).toBe(
        statsCopy.e1rm.sparklineName('E Bench', 3, formatTenths(first), formatTenths(latest)),
      );

      expect(within(squatLink).getByText(formatTenths(e1rmTenths(14000, 5, 0)))).toBeTruthy();
      expect(within(squatLink).getByText('best: 140 × 5 · RIR 0')).toBeTruthy();
      expect(within(squatLink).getByText(statsCopy.dash)).toBeTruthy();

      expect(benchLink.getAttribute('href')).toBe(`#${exerciseHistoryPath(BENCH_ID)}`);
      fireEvent.click(benchLink);
      expect(await screen.findByRole('heading', { level: 1, name: 'E Bench' })).toBeTruthy();
    });

    async function seedManyLifts(count: number) {
      const ids = Array.from({ length: count }, (_, position) => `test:trend-lift-${position + 1}`);
      await db.exercises.bulkPut(ids.map((id, position) => exercise(id, `Lift ${position + 1}`)));
      await db.sessions.put(finished('lifts', '2026-12-07'));
      await db.sets.bulkPut(
        ids.map((id, position) => setRow(`l${position}`, 'lifts', id, position, 100, 5, 2)),
      );
    }

    const openLinks = () => screen.queryAllByRole('link', { name: /^Open .* history$/ });

    it('shows the first 5 lifts, expands in place and collapses again with focus kept', async () => {
      await seedManyLifts(7);

      render(<Stats />);

      const showAll = await screen.findByRole('button', { name: statsCopy.e1rm.showAll(7) });
      expect(openLinks()).toHaveLength(5);

      showAll.focus();
      fireEvent.click(showAll);
      const showFirst = screen.getByRole('button', { name: statsCopy.e1rm.showFirst });
      expect(showFirst).toBe(showAll);
      expect(openLinks()).toHaveLength(7);
      expect(document.activeElement).toBe(showFirst);

      fireEvent.click(showFirst);
      expect(screen.getByRole('button', { name: statsCopy.e1rm.showAll(7) })).toBe(showAll);
      expect(openLinks()).toHaveLength(5);
      expect(document.activeElement).toBe(showAll);
    });

    it('has no expand button at 5 lifts', async () => {
      await seedManyLifts(5);

      render(<Stats />);

      await waitFor(() => expect(openLinks()).toHaveLength(5));
      expect(screen.queryByRole('button', { name: /^Show / })).toBeNull();
    });

    it('resets the expansion when Stats is left and opened again', async () => {
      await seedManyLifts(7);

      const first = render(<Stats />);
      fireEvent.click(await screen.findByRole('button', { name: statsCopy.e1rm.showAll(7) }));
      expect(openLinks()).toHaveLength(7);
      first.unmount();

      render(<Stats />);
      await screen.findByRole('button', { name: statsCopy.e1rm.showAll(7) });
      expect(openLinks()).toHaveLength(5);
    });

    it('says so when no set is eligible in the range', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('s1', '2026-12-07'));
      // 12 reps with no reserve is above 10 effective reps; a warm-up never counts.
      await db.sets.bulkPut([
        setRow('b1', 's1', BENCH_ID, 0, 60, 12, 0),
        setRow('b2', 's1', BENCH_ID, 1, 40, 5, 4, 'warmup'),
      ]);

      render(<Stats />);

      expect(await screen.findByText(statsCopy.e1rm.empty)).toBeTruthy();
      expect(openLinks()).toHaveLength(0);
    });
  });

  describe('Average RIR card', () => {
    const rirCard = () => screen.getByRole('region', { name: statsCopy.avgRir.title });

    async function seedRir(
      rows: { id: string; date: string; halves: number[] }[],
      exerciseId = BENCH_ID,
    ) {
      await db.exercises.put(exercise(exerciseId, 'E Bench'));
      await db.sessions.bulkPut(rows.map((row) => finished(row.id, row.date)));
      await db.sets.bulkPut(
        rows.flatMap((row) =>
          row.halves.map((halves, index) =>
            setRow(`${row.id}-${index}`, row.id, exerciseId, index, 100, 5, halves),
          ),
        ),
      );
    }

    // Means 7/6, 1 and 1 RIR: 1.06 rounds to 1.1; the 12 weeks before average 1.8.
    const THREE = [
      { id: 'p1', date: '2026-08-10', halves: [4, 4, 4, 3, 3] },
      { id: 'r1', date: '2026-11-23', halves: [2, 2, 3] },
      { id: 'r2', date: '2026-11-30', halves: [2, 2, 2] },
      { id: 'r3', date: '2026-12-07', halves: [2, 2] },
    ];

    it('shows the mean of the session means against the window before the range', async () => {
      await seedRir(THREE);

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.avgRir.title });
      const card = within(rirCard());
      expect(card.getByText(statsCopy.avgRir.sessions(3))).toBeTruthy();
      expect(card.getByText('1.1')).toBeTruthy();
      expect(card.getByText(statsCopy.avgRir.compare('12w', '1.8'))).toBeTruthy();
    });

    it('reads only the range average when the window before it is empty', async () => {
      await seedRir(THREE.slice(1));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.avgRir.title });
      const card = within(rirCard());
      expect(card.getByText(statsCopy.avgRir.avgOnly('12w'))).toBeTruthy();
      expect(card.queryByText(/was /)).toBeNull();
    });

    it('draws the chart with its axis, a name that states the figures and a data table', async () => {
      await seedRir(THREE.slice(1));

      render(<Stats />);

      const chart = await screen.findByRole('img', { name: /^Average RIR per session,/ });
      expect(chart.getAttribute('aria-label')).toBe(statsCopy.avgRir.chartName(3, '23 Nov', '1.0'));
      const card = within(rirCard());
      for (const label of [
        statsCopy.avgRir.axisTop,
        statsCopy.avgRir.axisMid,
        statsCopy.avgRir.axisBottom,
        statsCopy.avgRir.today,
      ]) {
        expect(card.getByText(label)).toBeTruthy();
      }
      expect(outsideTables(card.getAllByText('23 Nov'))).toHaveLength(1);
      const table = card.getByRole('table', { name: statsCopy.avgRir.tableCaption });
      const rows = within(table).getAllByRole('row');
      expect(rows.map((row) => row.textContent)).toEqual([
        `${statsCopy.avgRir.tableDate}${statsCopy.avgRir.tableRir}`,
        '23 Nov1.2',
        '30 Nov1.0',
        '7 Dec1.0',
      ]);
      expect(chart.querySelectorAll('circle')).toHaveLength(3);
    });

    it('draws a session above RIR 3 as a hollow dot and lists it in the name', async () => {
      await seedRir([
        { id: 'r1', date: '2026-11-30', halves: [2] },
        { id: 'r2', date: '2026-12-07', halves: [8] },
      ]);

      render(<Stats />);

      const chart = await screen.findByRole('img', { name: /^Average RIR per session,/ });
      expect(chart.getAttribute('aria-label')?.endsWith(' Above 3: 7 Dec 4.0.')).toBe(true);
      const dots = Array.from(chart.querySelectorAll('circle'));
      expect(dots.map((dot) => dot.getAttribute('data-clipped'))).toEqual([null, 'true']);
      const table = within(rirCard()).getByRole('table', { name: statsCopy.avgRir.tableCaption });
      expect(within(table).getByText('4.0')).toBeTruthy();
    });

    it('draws every dot at 26 sessions and only the latest at 27', async () => {
      const days = (count: number) =>
        Array.from({ length: count }, (_, offset) => {
          const day = new Date(Date.UTC(2026, 11, 8 - offset));
          return {
            id: `d${offset}`,
            date: day.toISOString().slice(0, 10),
            halves: [2],
          };
        });
      await seedRir(days(27));

      const { unmount } = render(<Stats />);
      const chart27 = await screen.findByRole('img', {
        name: /^Average RIR per session, 27 sessions/,
      });
      expect(chart27.querySelectorAll('circle')).toHaveLength(1);
      unmount();
      await db.sessions.delete('d26');

      render(<Stats />);
      const chart26 = await screen.findByRole('img', {
        name: /^Average RIR per session, 26 sessions/,
      });
      expect(chart26.querySelectorAll('circle')).toHaveLength(26);
    });

    it('says so when no session has a working set in the range', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('s1', '2026-12-07'));
      await db.sets.put(setRow('w1', 's1', BENCH_ID, 0, 40, 10, 4, 'warmup'));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.avgRir.title });
      expect(within(rirCard()).getByText(statsCopy.avgRir.empty)).toBeTruthy();
      expect(within(rirCard()).queryByText(statsCopy.noSessionsInRange)).toBeNull();
      expect(screen.queryByRole('img', { name: /^Average RIR per session,/ })).toBeNull();
    });
  });

  describe('both cards', () => {
    it('sit after Weekly volume in the order Estimated 1RM, Average RIR per session', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('s1', '2026-12-07'));
      await db.sets.put(setRow('b1', 's1', BENCH_ID, 0, 100, 5, 2));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.avgRir.title });
      const titles = screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent);
      const wanted: string[] = [
        statsCopy.weeklyVolume.title,
        statsCopy.e1rm.title,
        statsCopy.avgRir.title,
      ];
      expect(titles.filter((title) => wanted.includes(title ?? ''))).toEqual(wanted);
    });

    it('recompute when the range switches to 4w', async () => {
      await db.exercises.bulkPut([exercise(BENCH_ID, 'E Bench'), exercise(SQUAT_ID, 'E Squat')]);
      await db.sessions.bulkPut([finished('old', '2026-10-26'), finished('now', '2026-12-07')]);
      await db.sets.bulkPut([
        setRow('o1', 'old', SQUAT_ID, 0, 140, 5, 6),
        setRow('n1', 'now', BENCH_ID, 0, 100, 5, 2),
      ]);

      render(<Stats />);

      expect(await screen.findByRole('link', { name: 'Open E Squat history' })).toBeTruthy();
      const card = () => within(screen.getByRole('region', { name: statsCopy.avgRir.title }));
      expect(card().getByText(statsCopy.avgRir.sessions(2))).toBeTruthy();
      expect(card().getByText('2.0')).toBeTruthy();

      fireEvent.click(screen.getByRole('radio', { name: statsCopy.range.long['4w'] }));

      await waitFor(() =>
        expect(screen.queryByRole('link', { name: 'Open E Squat history' })).toBeNull(),
      );
      expect(screen.getByRole('link', { name: 'Open E Bench history' })).toBeTruthy();
      expect(card().getByText(statsCopy.avgRir.sessions(1))).toBeTruthy();
      expect(outsideTables(card().getAllByText('1.0'))).toHaveLength(1);
      // The session of 26 Oct falls in the 4 weeks before the range.
      expect(card().getByText(statsCopy.avgRir.compare('4w', '3.0'))).toBeTruthy();
    });
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import { loadStatsInput } from '../../db/statsRepo';
import { settingsCopy } from '../copy/settings';
import { formatWeekDay, statsCopy } from '../copy/stats';
import { Stats } from '../screens/Stats';
import { render } from '../test/render';
import { resetStatsView } from './viewState';

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(async () => {}),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

// A passthrough that counts: a settings write must not re-run the stats input query.
vi.mock('../../db/statsRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../db/statsRepo')>();
  return { ...actual, loadStatsInput: vi.fn(actual.loadStatsInput) };
});

// A passthrough that counts: a settings write must not re-run the stats input query.
vi.mock('../../db/statsRepo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../db/statsRepo')>();
  return { ...actual, loadStatsInput: vi.fn(actual.loadStatsInput) };
});

const BENCH_ID = 'test:cards-bench';
const settingsKeys = ['weeklySessionTarget', 'hardSetMaxRirHalves'];

function exercise(id: string, name: string, primaryMuscle = 'chest'): Exercise {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    equipment: 'barbell',
    primaryMuscle: primaryMuscle as Exercise['primaryMuscle'],
    loadType: 'external',
    source: 'custom',
    sourceId: null,
    datasetVersion: null,
    archivedAt: null,
  };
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

async function clearRows() {
  await db.transaction(
    'rw',
    [db.sessions, db.sets, db.exercises, db.sessionExercises, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sets.clear(),
        db.sessionExercises.clear(),
        db.exercises.where('id').startsWith('test:cards-').delete(),
        db.settings.bulkDelete(settingsKeys),
      ]);
    },
  );
}

describe('Stats settings cards', () => {
  beforeEach(async () => {
    resetStatsView();
    window.location.hash = '#/stats';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearRows();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  });

  afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '#/';
    await clearRows();
  });

  describe('Per muscle group card', () => {
    const muscleCard = () => screen.getByRole('region', { name: statsCopy.muscle.title });
    const row = (name: RegExp | string) => within(muscleCard()).getByRole('group', { name });

    /** Two complete weeks (23 and 30 Nov) with a chest set at RIR 2, 3, 3.5 and a warm-up at 0. */
    async function seedChestWeeks() {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.bulkPut([finished('s1', '2026-11-23'), finished('s2', '2026-11-30')]);
      await db.sets.bulkPut(
        ['s1', 's2'].flatMap((sessionId) => [
          setRow(`${sessionId}-w`, sessionId, BENCH_ID, 0, 40, 10, 0, 'warmup'),
          setRow(`${sessionId}-a`, sessionId, BENCH_ID, 1, 100, 5, 4),
          setRow(`${sessionId}-b`, sessionId, BENCH_ID, 2, 100, 5, 6),
          setRow(`${sessionId}-c`, sessionId, BENCH_ID, 3, 100, 5, 7),
        ]),
      );
    }

    it('changes the hard-set threshold from the card and the counts follow at once', async () => {
      await seedChestWeeks();

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.muscle.title });
      // RIR 2 and 3 count with the default threshold; RIR 3.5 and the warm-up do not.
      const chest = () => row(/^Chest:/);
      expect(within(chest()).getByText('2.0')).toBeTruthy();
      const opener = screen.getByRole('button', { name: settingsCopy.stats.thresholdName('3') });
      expect(opener.textContent).toBe(settingsCopy.stats.thresholdValue('3'));

      fireEvent.click(opener);
      fireEvent.click(
        await screen.findByRole('button', { name: settingsCopy.stats.thresholdSheet.raise }),
      );
      fireEvent.click(screen.getByRole('button', { name: settingsCopy.stats.thresholdSheet.save }));

      await waitFor(() => expect(within(chest()).getByText('3.0')).toBeTruthy());
      const changed = await screen.findByRole('button', {
        name: settingsCopy.stats.thresholdName('3.5'),
      });
      expect(changed.textContent).toBe(settingsCopy.stats.thresholdValue('3.5'));
      expect((await db.settings.get('hardSetMaxRirHalves'))?.value).toBe(7);
    });

    it('shows whole kg in Volume mode with a kg caption and keeps the segment across a remount', async () => {
      await seedChestWeeks();

      const first = render(<Stats />);
      await screen.findByRole('region', { name: statsCopy.muscle.title });
      fireEvent.click(within(muscleCard()).getByRole('radio', { name: statsCopy.muscle.volume }));

      // Three working sets of 100 kg x 5 a week; the warm-up is not volume.
      await waitFor(() => expect(within(row(/^Chest:/)).getByText('1,500')).toBeTruthy());
      expect(row(/^Chest:/).getAttribute('aria-label')).toBe('Chest: 1,500 kg per week');
      expect(within(muscleCard()).getByText(statsCopy.muscle.kgCaption)).toBeTruthy();
      expect(
        within(muscleCard()).queryByRole('button', {
          name: settingsCopy.stats.thresholdName('3'),
        }),
      ).toBeNull();
      first.unmount();

      render(<Stats />);
      await screen.findByRole('region', { name: statsCopy.muscle.title });
      const volume = within(muscleCard()).getByRole('radio', { name: statsCopy.muscle.volume });
      expect((volume as HTMLInputElement).checked).toBe(true);
    });

    it('leaves the delta column empty while the previous window is empty', async () => {
      await seedChestWeeks();

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.muscle.title });
      expect(row(/^Chest:/).getAttribute('aria-label')).toBe(
        statsCopy.muscle.rowHard('Chest', '2.0', '', statsCopy.range.span['12w']),
      );
    });

    it('states the change against the previous window in both modes', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      const before = ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'];
      const now = ['2026-11-16', '2026-11-23', '2026-11-30'];
      await db.sessions.bulkPut([
        ...before.map((date, index) => finished(`p${index}`, date)),
        ...now.map((date, index) => finished(`n${index}`, date)),
      ]);
      await db.sets.bulkPut([
        // 100 kg x 10 = 1,000 kg and one hard set a week before the range ...
        ...before.map((_, index) => setRow(`p${index}-a`, `p${index}`, BENCH_ID, 0, 100, 10, 2)),
        // ... and 100 kg x 15 = 1,500 kg and two hard sets a week in it.
        ...now.flatMap((_, index) => [
          setRow(`n${index}-a`, `n${index}`, BENCH_ID, 0, 100, 10, 2),
          setRow(`n${index}-b`, `n${index}`, BENCH_ID, 1, 100, 5, 2),
        ]),
      ]);

      render(<Stats />);
      await screen.findByRole('region', { name: statsCopy.muscle.title });
      fireEvent.click(screen.getByRole('radio', { name: statsCopy.range.long['4w'] }));

      const span = statsCopy.range.span['4w'];
      await waitFor(() =>
        expect(row(/^Chest:/).getAttribute('aria-label')).toBe(
          statsCopy.muscle.rowHard('Chest', '2.0', '+1.0', span),
        ),
      );
      expect(within(row(/^Chest:/)).getByText('+1.0')).toBeTruthy();

      fireEvent.click(within(muscleCard()).getByRole('radio', { name: statsCopy.muscle.volume }));
      await waitFor(() =>
        expect(row(/^Chest:/).getAttribute('aria-label')).toBe(
          statsCopy.muscle.rowVolume('Chest', '1,500', '+50%', span),
        ),
      );
      // A group with nothing in either window has no percentage to state.
      expect(row(/^Back:/).getAttribute('aria-label')).toBe(
        statsCopy.muscle.rowVolume('Back', '0', '—', span),
      );
    });

    it('reads a dash for every value and says no week is complete in the first week', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('now', '2026-12-08'));
      await db.sets.put(setRow('n1', 'now', BENCH_ID, 0, 100, 5, 2));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.muscle.title });
      const card = within(muscleCard());
      expect(card.getAllByText(statsCopy.dash)).toHaveLength(10);
      expect(card.getByText(statsCopy.noCompleteWeek)).toBeTruthy();
      expect(row(/^Chest:/).getAttribute('aria-label')).toBe('Chest: — hard sets per week');
    });

    it('hides the segment and the caption row when the range holds no session', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('old', '2026-09-01'));
      await db.sets.put(setRow('o1', 'old', BENCH_ID, 0, 100, 5, 2));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.muscle.title });
      const card = within(muscleCard());
      expect(card.getByText(statsCopy.noSessionsInRange)).toBeTruthy();
      expect(card.queryByRole('radiogroup', { name: statsCopy.muscle.segmentGroup })).toBeNull();
      expect(card.queryByRole('button')).toBeNull();
    });
  });

  describe('Attendance card', () => {
    const attendanceCard = () => screen.getByRole('region', { name: statsCopy.attendance.title });
    const copy = statsCopy.attendance;

    // Complete weeks 16, 23 and 30 Nov hold 3, 3 and 1 sessions (7 / 3 = 2.3, two weeks at the
    // default target of 3); this week holds two. The longest gap is 4 days (27 Nov to 2 Dec).
    const WEEKS = [
      '2026-11-16',
      '2026-11-18',
      '2026-11-20',
      '2026-11-23',
      '2026-11-25',
      '2026-11-27',
      '2026-12-02',
      '2026-12-07',
      '2026-12-08',
    ];

    async function seedAttendance(dates = WEEKS) {
      await db.sessions.bulkPut(dates.map((date, index) => finished(`a${index}`, date)));
    }

    function outsideTables(elements: HTMLElement[]): HTMLElement[] {
      return elements.filter((element) => element.closest('table') === null);
    }

    it('shows the three figures with their names and the range as the caption', async () => {
      await seedAttendance();

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const card = within(attendanceCard());
      expect(card.getByText(statsCopy.range.long['12w'])).toBeTruthy();

      const perWeek = card.getByRole('group', { name: copy.perWeekName('2.3') });
      expect(within(perWeek).getByText('2.3')).toBeTruthy();
      expect(within(perWeek).getByText(copy.perWeekCaption)).toBeTruthy();

      const atTarget = card.getByRole('group', { name: copy.atTargetName(2, 3) });
      expect(within(atTarget).getByText('2')).toBeTruthy();
      expect(within(atTarget).getByText(copy.atTargetOf(3).trim())).toBeTruthy();
      expect(within(atTarget).getByText(copy.atTargetCaption)).toBeTruthy();

      const gap = card.getByRole('group', { name: copy.gapName(4) });
      expect(within(gap).getByText(copy.gapValue(4))).toBeTruthy();
      expect(within(gap).getByText(copy.gapCaption)).toBeTruthy();

      expect(card.getByText(copy.thisWeek)).toBeTruthy();
      expect(card.getByText(copy.thisWeekValue(2, 3))).toBeTruthy();
    });

    it('reads a dash for the two weekly figures in the first week and still draws the calendar', async () => {
      await seedAttendance(['2026-12-08']);

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const card = within(attendanceCard());
      expect(card.getAllByText(statsCopy.dash)).toHaveLength(2);
      expect(card.getByText(copy.thisWeekValue(1, 3))).toBeTruthy();
      expect(card.getByRole('img', { name: copy.calendarName(1) })).toBeTruthy();
      expect(card.getByText(copy.gapValue(0))).toBeTruthy();
    });

    it('draws 12 week rows of 7 cells with state, today, row labels and a data table', async () => {
      await seedAttendance();

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const card = within(attendanceCard());
      expect(card.getByText(copy.calendarLabel)).toBeTruthy();

      const calendar = card.getByRole('img', { name: copy.calendarName(9) });
      const headers = Array.from(calendar.querySelectorAll('[data-part="header"]'));
      expect(headers).toHaveLength(8);
      expect(headers.every((header) => header.getAttribute('aria-hidden') === 'true')).toBe(true);
      expect(headers.map((header) => header.textContent)).toEqual(['', ...copy.weekdayLetters]);

      // Rows 1, 5 and 9 carry the Monday: 21 Sep, 19 Oct and 16 Nov.
      const labels = Array.from(calendar.querySelectorAll('[data-part="label"]'));
      expect(labels).toHaveLength(12);
      const labelled = new Map([
        [0, '2026-09-21'],
        [4, '2026-10-19'],
        [8, '2026-11-16'],
      ]);
      expect(labels.map((label) => label.textContent)).toEqual(
        labels.map((_, index) => {
          const week = labelled.get(index);
          return week === undefined ? '' : formatWeekDay(week, 2026);
        }),
      );

      const cells = Array.from(calendar.querySelectorAll('[data-state]'));
      expect(cells).toHaveLength(84);
      const count = (state: string) =>
        cells.filter((cell) => cell.getAttribute('data-state') === state).length;
      expect(count('trained')).toBe(9);
      // Wednesday 9 Dec is today; Thursday to Sunday of this week are still to come.
      expect(count('future')).toBe(4);
      expect(count('rest')).toBe(84 - 9 - 4);
      const today = cells.filter((cell) => cell.getAttribute('data-today') === 'true');
      expect(today.map((cell) => cell.getAttribute('data-date'))).toEqual(['2026-12-09']);
      expect(today[0]?.getAttribute('data-state')).toBe('rest');
      expect(outsideTables(card.getAllByText(copy.legendTrained))).toHaveLength(1);
      expect(card.getByText(copy.legendRest)).toBeTruthy();

      const table = card.getByRole('table', { name: copy.tableCaption });
      expect(
        within(table)
          .getAllByRole('columnheader')
          .map((cell) => cell.textContent),
      ).toEqual([copy.tableWeek, copy.tableDays, copy.tableSessions]);
      const body = table.querySelectorAll('tbody tr');
      expect(body).toHaveLength(12);
      expect(body[11]?.textContent).toBe(`${formatWeekDay('2026-12-07', 2026)}Monday, Tuesday2`);
      expect(body[0]?.textContent).toBe(`${formatWeekDay('2026-09-21', 2026)}0`);
    });

    it('does not count an active session or fill its day', async () => {
      await seedAttendance();
      await db.sessions.put({ ...finished('live', '2026-12-09'), status: 'active', endedAt: null });

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const card = within(attendanceCard());
      expect(card.getByText(copy.thisWeekValue(2, 3))).toBeTruthy();
      const calendar = card.getByRole('img', { name: copy.calendarName(9) });
      const todayCell = calendar.querySelector('[data-date="2026-12-09"]');
      expect(todayCell?.getAttribute('data-state')).toBe('rest');
    });

    it('changes the weekly target from the legend and the figures follow at once', async () => {
      await seedAttendance();

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const opener = within(attendanceCard()).getByRole('button', {
        name: settingsCopy.stats.targetName(3),
      });
      expect(opener.textContent).toBe(copy.targetButton(3));

      fireEvent.click(opener);
      fireEvent.click(
        await screen.findByRole('button', { name: settingsCopy.stats.targetSheet.raise }),
      );
      fireEvent.click(screen.getByRole('button', { name: settingsCopy.stats.targetSheet.save }));

      await waitFor(() =>
        expect(within(attendanceCard()).getByText(copy.thisWeekValue(2, 4))).toBeTruthy(),
      );
      const card = within(attendanceCard());
      // No complete week reached 4 sessions.
      expect(card.getByRole('group', { name: copy.atTargetName(0, 3) })).toBeTruthy();
      const changed = card.getByRole('button', { name: settingsCopy.stats.targetName(4) });
      expect(changed.textContent).toBe(copy.targetButton(4));
      expect((await db.settings.get('weeklySessionTarget'))?.value).toBe(4);
      expect(await screen.findByText(settingsCopy.stats.targetSheet.saved(4))).toBeTruthy();
    });

    it('states a met target as plain text with no change of colour or state', async () => {
      await seedAttendance();
      await db.settings.put({ key: 'weeklySessionTarget', value: 2 });

      render(<Stats />);

      await screen.findByRole('region', { name: copy.title });
      const card = within(attendanceCard());
      const met = card.getByText(copy.thisWeekValue(2, 2));
      const unmet = card.getByText(copy.thisWeek);
      expect(met.tagName).toBe('P');
      expect(met.getAttribute('data-state')).toBeNull();
      expect(met.closest('[role="progressbar"]')).toBeNull();
      expect(unmet).toBeTruthy();
    });
  });

  describe('the whole screen', () => {
    it('lists the cards in the order Weekly volume, Estimated 1RM, muscle, Average RIR, Attendance', async () => {
      await db.exercises.put(exercise(BENCH_ID, 'E Bench'));
      await db.sessions.put(finished('s1', '2026-12-07'));
      await db.sets.put(setRow('b1', 's1', BENCH_ID, 0, 100, 5, 2));

      render(<Stats />);

      await screen.findByRole('region', { name: statsCopy.attendance.title });
      const titles = screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent);
      expect(titles).toEqual([
        statsCopy.weeklyVolume.title,
        statsCopy.e1rm.title,
        statsCopy.muscle.title,
        statsCopy.avgRir.title,
        statsCopy.attendance.title,
      ]);
    });

    it('does not re-run the stats input query when a setting is saved', async () => {
      await db.sessions.bulkPut([finished('s1', '2026-11-30'), finished('s2', '2026-12-07')]);
      const loads = vi.mocked(loadStatsInput);

      render(<Stats />);

      const opener = await screen.findByRole('button', {
        name: settingsCopy.stats.targetName(3),
      });
      await waitFor(() => expect(loads).toHaveBeenCalled());
      const before = loads.mock.calls.length;

      fireEvent.click(opener);
      fireEvent.click(
        await screen.findByRole('button', { name: settingsCopy.stats.targetSheet.raise }),
      );
      fireEvent.click(screen.getByRole('button', { name: settingsCopy.stats.targetSheet.save }));
      expect(
        await screen.findByRole('button', { name: settingsCopy.stats.targetName(4) }),
      ).toBeTruthy();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(loads.mock.calls.length).toBe(before);
    });
  });
});

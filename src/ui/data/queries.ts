import { type ExerciseHistoryInput, loadExerciseHistory } from '../../db/exerciseHistoryRepo';
import {
  type HistoryPage,
  type HistorySummary,
  lastFinishedSession,
  loadHistoryPage,
} from '../../db/historyRepo';
import { loadSessionRecap, type SessionRecapData } from '../../db/recapRepo';
import { db } from '../../db/schema';
import { loadActiveSessionView, type SessionView } from '../../db/sessionRepo';
import { loadStatsSettings, type StatsSettings } from '../../db/settingsRepo';
import { loadStatsInput } from '../../db/statsRepo';
import { listSavedWorkouts, type SavedWorkoutRow } from '../../db/templateRepo';
import type { StatsInput } from '../../domain/stats/statsBase';
import { loadWindowStart, type RangeId, weekStart, type YMD } from '../../domain/stats/weeks';
import { localDay } from '../../domain/time';
import { settingsQuery } from '../settings/settingsData';
import { exerciseIdFromParam } from '../stats/routes';
import { readStatsRange } from '../stats/viewState';
import type { Query } from './liveData';

// The reads behind each screen. A screen and the preloader use the same query, so a preloaded
// answer is the one the screen shows.

/** The live session with its cards; null when no session is active. */
export const activeSessionQuery: Query<SessionView | null> = {
  key: 'active-session',
  read: () => loadActiveSessionView(db),
};

export const savedWorkoutsQuery: Query<SavedWorkoutRow[]> = {
  key: 'saved-workouts',
  read: () => listSavedWorkouts(db),
};

export const lastSessionQuery: Query<HistorySummary | null> = {
  key: 'last-session',
  read: () => lastFinishedSession(db),
};

/** Rows added to the history list by the first read and by each Show more tap (D-25). */
export const HISTORY_PAGE_SIZE = 30;

export function historyQuery(limit: number): Query<HistoryPage> {
  return { key: `history/${limit}`, read: () => loadHistoryPage(db, limit) };
}

export function sessionRecapQuery(sessionId: string): Query<SessionRecapData | null> {
  return { key: `session/${sessionId}`, read: () => loadSessionRecap(db, sessionId) };
}

export function exerciseHistoryQuery(exerciseId: string): Query<ExerciseHistoryInput> {
  return { key: `exercise/${exerciseId}`, read: () => loadExerciseHistory(db, exerciseId) };
}

/** The first day the Stats figures of a range need. */
export function statsFrom(today: YMD, range: RangeId): YMD {
  return loadWindowStart(weekStart(today), range);
}

export function statsQuery(from: YMD): Query<StatsInput> {
  return { key: `stats/${from}`, read: () => loadStatsInput(db, from) };
}

export const statsSettingsQuery: Query<StatsSettings> = {
  key: 'stats-settings',
  read: () => loadStatsSettings(db),
};

/** The screens worth having ready before they are opened, the likeliest first. */
export const PRELOADED_SCREENS = ['/', '/workouts', '/history', '/settings', '/stats'] as const;

/** The reads of the screen at a route; none for a route that is not preloaded. */
export function queriesFor(path: string): Query<unknown>[] {
  switch (path) {
    case '/':
      return [activeSessionQuery, savedWorkoutsQuery, lastSessionQuery];
    case '/workouts':
      return [activeSessionQuery, savedWorkoutsQuery];
    case '/history':
      return [historyQuery(HISTORY_PAGE_SIZE)];
    case '/settings':
      return [settingsQuery];
    case '/stats':
      return [statsQuery(statsFrom(localDay(new Date()), readStatsRange())), statsSettingsQuery];
  }
  const [, section, param, ...rest] = path.split('/');
  if (param === undefined || param === '' || rest.length > 0) return [];
  if (section === 'history') return [sessionRecapQuery(param)];
  if (section === 'exercises') {
    const exerciseId = exerciseIdFromParam(param);
    return exerciseId === null ? [] : [exerciseHistoryQuery(exerciseId)];
  }
  return [];
}

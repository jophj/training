import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAllData } from '../../db/backupRepo';
import { createDb, type SetEntry, type TrainingDb } from '../../db/schema';
import { parseRestTimerRow, type RestTimerRow } from '../../domain/session/restTimer';
import type { RestAlertStatus, RestAlertsPort } from '../../platform/restAlerts';
import { createRestService } from './restService';

const LOGGED_AT = 5_000_000;
const opened: TrainingDb[] = [];

/** An alert port that only answers status reads. */
function fakeAlerts() {
  const state: { status: RestAlertStatus } = { status: { display: 'granted', exact: 'granted' } };
  const port: RestAlertsPort = {
    status: async () => state.status,
    requestPermission: async () => 'granted',
    openExactAlarmSettings: async () => {},
    schedule: async () => 'none',
    cancel: async () => {},
    onTap: async () => () => {},
  };
  return {
    port,
    setStatus(next: RestAlertStatus) {
      state.status = next;
    },
  };
}

function freshDb(): TrainingDb {
  const database = createDb(`rest-test-${crypto.randomUUID()}`);
  opened.push(database);
  return database;
}

function setAt(loggedAt: number, id = 'set1'): SetEntry {
  return {
    id,
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: 'ex',
    index: 0,
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    kind: 'normal',
    loggedAt,
  };
}

async function storedRow(database: TrainingDb): Promise<RestTimerRow | null> {
  return parseRestTimerRow((await database.meta.get('restTimer'))?.value);
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  for (const database of opened.splice(0)) {
    database.close();
    await database.delete();
  }
});

describe('restService.start', () => {
  it('writes exactly sessionId, setId and startedAt = loggedAt, even with a stored restSeconds row', async () => {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: 90 });
    await createRestService({ database, alerts: fakeAlerts().port }).start(setAt(LOGGED_AT));
    expect((await database.meta.get('restTimer'))?.value).toEqual({
      sessionId: 'live',
      setId: 'set1',
      startedAt: LOGGED_AT,
    });
  });

  it('replaces an earlier row with the latest set', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });
    await service.start(setAt(LOGGED_AT, 'first'));
    await service.start(setAt(LOGGED_AT + 600_000, 'second'));
    expect(await storedRow(database)).toEqual({
      sessionId: 'live',
      setId: 'second',
      startedAt: LOGGED_AT + 600_000,
    });
    expect(await database.meta.where('key').equals('restTimer').count()).toBe(1);
  });

  it('is never part of the exported data (meta is device-local)', async () => {
    const database = freshDb();
    await createRestService({ database, alerts: fakeAlerts().port }).start(setAt(LOGGED_AT));
    expect(JSON.stringify(await readAllData(database))).not.toContain('restTimer');
  });
});

describe('restService.clear', () => {
  it('deletes the row', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });
    await service.start(setAt(LOGGED_AT));
    await service.clear();
    expect(await database.meta.get('restTimer')).toBeUndefined();
  });
});

describe('restService with a failing database', () => {
  it('resolves every method when the database rejects', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });
    database.close();
    await expect(service.start(setAt(LOGGED_AT))).resolves.toBeUndefined();
    await expect(service.clear()).resolves.toBeUndefined();
    await expect(service.reconcile('live')).resolves.toBeUndefined();
  });
});

describe('restService.reconcile', () => {
  const row: RestTimerRow = { sessionId: 'live', setId: 'set1', startedAt: LOGGED_AT };

  it('deletes the row when no session is active', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'restTimer', value: row });
    await createRestService({ database, alerts: fakeAlerts().port }).reconcile(null);
    expect(await database.meta.get('restTimer')).toBeUndefined();
  });

  it('deletes the row when another session is active', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'restTimer', value: row });
    await createRestService({ database, alerts: fakeAlerts().port }).reconcile('other');
    expect(await database.meta.get('restTimer')).toBeUndefined();
  });

  it('keeps the active session row', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'restTimer', value: row });
    await createRestService({ database, alerts: fakeAlerts().port }).reconcile('live');
    expect(await storedRow(database)).toEqual(row);
  });

  it('does nothing without a row and leaves a junk row alone', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });

    await service.reconcile('live');
    expect(await database.meta.get('restTimer')).toBeUndefined();

    await database.meta.put({ key: 'restTimer', value: 'junk' });
    await service.reconcile('live');
    expect((await database.meta.get('restTimer'))?.value).toBe('junk');
  });
});

describe('restService alert status store', () => {
  it('is null before the first read, then holds what the port reported', async () => {
    const database = freshDb();
    const alerts = fakeAlerts();
    const service = createRestService({ database, alerts: alerts.port });
    expect(service.getAlertStatus()).toBeNull();

    await service.refreshAlertStatus();

    expect(service.getAlertStatus()).toEqual({ display: 'granted', exact: 'granted' });
  });

  it('notifies subscribers once per change and not for an unchanged read', async () => {
    const database = freshDb();
    const alerts = fakeAlerts();
    const service = createRestService({ database, alerts: alerts.port });
    const listener = vi.fn();
    const unsubscribe = service.subscribeAlertStatus(listener);

    await service.refreshAlertStatus();
    await service.refreshAlertStatus();
    expect(listener).toHaveBeenCalledTimes(1);

    alerts.setStatus({ display: 'denied', exact: 'granted' });
    await service.refreshAlertStatus();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(service.getAlertStatus()?.display).toBe('denied');

    unsubscribe();
    alerts.setStatus({ display: 'granted', exact: 'denied' });
    await service.refreshAlertStatus();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('resolves when the port rejects and keeps the last status', async () => {
    const database = freshDb();
    const alerts = fakeAlerts();
    const service = createRestService({ database, alerts: alerts.port });
    await service.refreshAlertStatus();
    alerts.port.status = async () => {
      throw new Error('x');
    };

    await expect(service.refreshAlertStatus()).resolves.toBeUndefined();
    expect(service.getAlertStatus()?.display).toBe('granted');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAllData } from '../../db/backupRepo';
import { createDb, type Exercise, type SetEntry, type TrainingDb } from '../../db/schema';
import { parseRestTimerRow, type RestTimerRow } from '../../domain/session/restTimer';
import type { RestAlertStatus, RestAlertsPort } from '../../platform/restAlerts';
import { createRestService } from './restService';

const LOGGED_AT = 5_000_000;
const opened: TrainingDb[] = [];

interface AlertCall {
  name: 'schedule' | 'cancel';
  args: unknown[];
}

/** A recording alert port. `result` is what every schedule resolves to. */
function fakeAlerts(result: 'native' | 'none' = 'native') {
  const calls: AlertCall[] = [];
  const state: { status: RestAlertStatus } = { status: { display: 'granted', exact: 'granted' } };
  const port: RestAlertsPort = {
    status: async () => state.status,
    requestPermission: async () => 'granted',
    openExactAlarmSettings: async () => {},
    schedule: async (...args) => {
      calls.push({ name: 'schedule', args });
      return result;
    },
    cancel: async () => {
      calls.push({ name: 'cancel', args: [] });
    },
    onTap: async () => () => {},
  };
  return {
    port,
    calls,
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
  it('writes endsAt = loggedAt + the default 120 s when no setting is stored', async () => {
    const database = freshDb();
    await createRestService({ database, alerts: fakeAlerts().port }).start(setAt(LOGGED_AT));
    expect(await storedRow(database)).toEqual({
      sessionId: 'live',
      setId: 'set1',
      startedAt: LOGGED_AT,
      endsAt: LOGGED_AT + 120_000,
    });
  });

  it('writes endsAt = loggedAt + 90 000 with restSeconds 90', async () => {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: 90 });
    await createRestService({ database, alerts: fakeAlerts().port }).start(setAt(LOGGED_AT));
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 90_000);
  });

  it('replaces an earlier running or ended row with the latest set', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });
    await service.start(setAt(LOGGED_AT, 'first'));
    await service.start(setAt(LOGGED_AT + 600_000, 'second'));
    expect(await storedRow(database)).toMatchObject({
      setId: 'second',
      startedAt: LOGGED_AT + 600_000,
      endsAt: LOGGED_AT + 600_000 + 120_000,
    });
    expect(await database.meta.where('key').equals('restTimer').count()).toBe(1);
  });

  it('is never part of the exported data (meta is device-local)', async () => {
    const database = freshDb();
    await createRestService({ database, alerts: fakeAlerts().port }).start(setAt(LOGGED_AT));
    expect(JSON.stringify(await readAllData(database))).not.toContain('restTimer');
  });
});

describe('restService.adjust', () => {
  async function started(now: number, restSeconds = 90) {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: restSeconds });
    const service = createRestService({ database, alerts: fakeAlerts().port, now: () => now });
    await service.start(setAt(LOGGED_AT));
    return { database, service };
  }

  it('moves the end 30 s back', async () => {
    const { database, service } = await started(LOGGED_AT);
    await service.adjust(-30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 60_000);
  });

  it('writes endsAt = now when 30 s back passes now (silent end)', async () => {
    const now = LOGGED_AT + 80_000;
    const { database, service } = await started(now);
    await service.adjust(-30_000);
    expect((await storedRow(database))?.endsAt).toBe(now);
  });

  it('moves the end 30 s forward', async () => {
    const { database, service } = await started(LOGGED_AT);
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 120_000);
  });

  it('caps the remaining time at ten minutes', async () => {
    const { database, service } = await started(LOGGED_AT, 300);
    await database.meta.put({
      key: 'restTimer',
      value: {
        sessionId: 'live',
        setId: 'set1',
        startedAt: LOGGED_AT,
        endsAt: LOGGED_AT + 590_000,
      },
    });
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 600_000);
  });

  it('ignores an ended rest', async () => {
    const now = LOGGED_AT + 200_000;
    const { database, service } = await started(now);
    await service.adjust(30_000);
    expect((await storedRow(database))?.endsAt).toBe(LOGGED_AT + 90_000);
  });

  it('does nothing without a row', async () => {
    const database = freshDb();
    await createRestService({ database, alerts: fakeAlerts().port, now: () => LOGGED_AT }).adjust(
      30_000,
    );
    expect(await storedRow(database)).toBeNull();
  });

  it('ignores a junk row', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'restTimer', value: 'junk' });
    await createRestService({ database, alerts: fakeAlerts().port, now: () => LOGGED_AT }).adjust(
      -30_000,
    );
    expect((await database.meta.get('restTimer'))?.value).toBe('junk');
  });
});

describe('restService.skip, hide and clear', () => {
  for (const method of ['skip', 'hide', 'clear'] as const) {
    it(`${method} deletes the row`, async () => {
      const database = freshDb();
      const service = createRestService({ database, alerts: fakeAlerts().port });
      await service.start(setAt(LOGGED_AT));
      await service[method]();
      expect(await database.meta.get('restTimer')).toBeUndefined();
    });
  }
});

describe('restService with a failing database', () => {
  it('resolves every method when the database rejects', async () => {
    const database = freshDb();
    const service = createRestService({
      database,
      alerts: fakeAlerts().port,
      now: () => LOGGED_AT,
    });
    database.close();
    await expect(service.start(setAt(LOGGED_AT))).resolves.toBeUndefined();
    await expect(service.adjust(30_000)).resolves.toBeUndefined();
    await expect(service.skip()).resolves.toBeUndefined();
    await expect(service.hide()).resolves.toBeUndefined();
    await expect(service.clear()).resolves.toBeUndefined();
  });
});

const BENCH: Exercise = {
  id: 'ex',
  name: 'Bench press',
  nameKey: 'bench press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

describe('restService alerts (LOG-06)', () => {
  it('start schedules the alert at endsAt with the exercise name and the rest length', async () => {
    const database = freshDb();
    await database.exercises.put(BENCH);
    const { port, calls } = fakeAlerts('native');
    const service = createRestService({ database, alerts: port });

    await service.start(setAt(LOGGED_AT));

    expect(calls).toEqual([
      {
        name: 'schedule',
        args: [LOGGED_AT + 120_000, 'Rest over', 'Bench press · 2:00 rest'],
      },
    ]);
    expect(service.alertMode()).toBe('native');
  });

  it('start falls back to the length alone when the exercise is gone', async () => {
    const database = freshDb();
    await database.settings.put({ key: 'restSeconds', value: 90 });
    const { port, calls } = fakeAlerts('native');

    await createRestService({ database, alerts: port }).start(setAt(LOGGED_AT));

    expect(calls[0]?.args).toEqual([LOGGED_AT + 90_000, 'Rest over', '1:30 rest']);
  });

  it('keeps alertMode none when the port schedules nothing', async () => {
    const database = freshDb();
    const { port } = fakeAlerts('none');
    const service = createRestService({ database, alerts: port });

    await service.start(setAt(LOGGED_AT));

    expect(service.alertMode()).toBe('none');
  });

  it('adjust schedules the moved end with the new length in the text', async () => {
    const database = freshDb();
    await database.exercises.put(BENCH);
    await database.sets.put(setAt(LOGGED_AT));
    const { port, calls } = fakeAlerts('native');
    const service = createRestService({ database, alerts: port, now: () => LOGGED_AT });
    await service.start(setAt(LOGGED_AT));
    calls.length = 0;

    await service.adjust(30_000);

    expect(calls).toEqual([
      {
        name: 'schedule',
        args: [LOGGED_AT + 150_000, 'Rest over', 'Bench press · 2:30 rest'],
      },
    ]);
  });

  it('adjust cancels the alert when -30s ends the rest silently', async () => {
    const database = freshDb();
    const now = LOGGED_AT + 100_000;
    const { port, calls } = fakeAlerts('native');
    const service = createRestService({ database, alerts: port, now: () => now });
    await service.start(setAt(LOGGED_AT));
    calls.length = 0;

    await service.adjust(-30_000);

    expect(calls.map((call) => call.name)).toEqual(['cancel']);
    expect(service.alertMode()).toBe('none');
  });

  for (const method of ['skip', 'hide', 'clear'] as const) {
    it(`${method} cancels the alert`, async () => {
      const database = freshDb();
      const { port, calls } = fakeAlerts('native');
      const service = createRestService({ database, alerts: port });
      await service.start(setAt(LOGGED_AT));
      calls.length = 0;

      await service[method]();

      expect(calls.map((call) => call.name)).toEqual(['cancel']);
      expect(service.alertMode()).toBe('none');
    });
  }

  it('orders two quick starts so the later rest holds the last alert', async () => {
    const database = freshDb();
    const { port, calls } = fakeAlerts('native');
    const service = createRestService({ database, alerts: port });

    await Promise.all([
      service.start(setAt(LOGGED_AT, 'first')),
      service.start(setAt(LOGGED_AT + 5_000, 'second')),
    ]);

    const scheduled = calls.filter((call) => call.name === 'schedule');
    expect(scheduled.at(-1)?.args[0]).toBe(LOGGED_AT + 5_000 + 120_000);
  });
});

describe('restService.reconcile (LOG-05, LOG-06)', () => {
  function row(sessionId: string, endsAt: number): RestTimerRow {
    return { sessionId, setId: 'set1', startedAt: endsAt - 120_000, endsAt };
  }

  async function seeded(value: unknown, result: 'native' | 'none' = 'native') {
    const database = freshDb();
    await database.exercises.put(BENCH);
    await database.sets.put(setAt(LOGGED_AT));
    await database.meta.put({ key: 'restTimer', value });
    const alerts = fakeAlerts(result);
    const service = createRestService({ database, alerts: alerts.port, now: () => LOGGED_AT });
    return { database, service, ...alerts };
  }

  it('deletes the row and cancels the alert when no session is active', async () => {
    const { database, service, calls } = await seeded(row('live', LOGGED_AT + 60_000));

    await service.reconcile(null);

    expect(await database.meta.get('restTimer')).toBeUndefined();
    expect(calls.map((call) => call.name)).toEqual(['cancel']);
    expect(service.alertMode()).toBe('none');
  });

  it('deletes the row and cancels the alert when another session is active', async () => {
    const { database, service, calls } = await seeded(row('live', LOGGED_AT + 60_000));

    await service.reconcile('other');

    expect(await database.meta.get('restTimer')).toBeUndefined();
    expect(calls.map((call) => call.name)).toEqual(['cancel']);
  });

  it('cancels then schedules the same end for the active session with 60 s left', async () => {
    const { database, service, calls } = await seeded(row('live', LOGGED_AT + 60_000));

    await service.reconcile('live');

    expect(calls).toEqual([
      { name: 'cancel', args: [] },
      { name: 'schedule', args: [LOGGED_AT + 60_000, 'Rest over', 'Bench press · 2:00 rest'] },
    ]);
    expect(await storedRow(database)).toEqual(row('live', LOGGED_AT + 60_000));
    expect(service.alertMode()).toBe('native');
  });

  it('falls back to the length alone when the set of the row is gone', async () => {
    const { database, service, calls } = await seeded(row('live', LOGGED_AT + 60_000));
    await database.sets.clear();

    await service.reconcile('live');

    expect(calls.at(-1)?.args[2]).toBe('2:00 rest');
  });

  it('adds no alert for a past end and keeps the row', async () => {
    const { database, service, calls } = await seeded(row('live', LOGGED_AT - 5_000));

    await service.reconcile('live');

    expect(calls).toEqual([]);
    expect(await storedRow(database)).toEqual(row('live', LOGGED_AT - 5_000));
    expect(service.alertMode()).toBe('none');
  });

  it('adds no alert for an end within one second of now', async () => {
    const { service, calls } = await seeded(row('live', LOGGED_AT + 1_000));

    await service.reconcile('live');

    expect(calls).toEqual([]);
  });

  it('keeps alertMode none when the port schedules nothing', async () => {
    const { service } = await seeded(row('live', LOGGED_AT + 60_000), 'none');

    await service.reconcile('live');

    expect(service.alertMode()).toBe('none');
  });

  it('does nothing without a row and leaves a junk row alone', async () => {
    const database = freshDb();
    const alerts = fakeAlerts();
    const service = createRestService({ database, alerts: alerts.port, now: () => LOGGED_AT });

    await service.reconcile('live');
    expect(alerts.calls).toEqual([]);

    await database.meta.put({ key: 'restTimer', value: 'junk' });
    await service.reconcile('live');
    expect(alerts.calls).toEqual([]);
    expect((await database.meta.get('restTimer'))?.value).toBe('junk');
  });

  it('resolves when the database rejects', async () => {
    const database = freshDb();
    const service = createRestService({ database, alerts: fakeAlerts().port });
    database.close();

    await expect(service.reconcile('live')).resolves.toBeUndefined();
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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAndroidRestAlerts,
  createWebRestAlerts,
  type LocalNotificationsNative,
  REST_ALERT_ID,
  REST_CHANNEL_ID,
} from './restAlerts';

const NOW = 1_000_000;
const ENDS_AT = NOW + 120_000;

type Permission = 'granted' | 'prompt' | 'prompt-with-rationale' | 'denied';

interface Fake {
  native: LocalNotificationsNative;
  calls: { name: string; args: unknown }[];
  names(): string[];
  of(name: string): unknown[];
}

/** A recording stand-in for the plugin. Every call resolves unless an override says otherwise. */
function fakeNative(
  options: {
    display?: Permission;
    exact?: Permission;
    overrides?: Partial<Record<keyof LocalNotificationsNative, () => Promise<unknown>>>;
  } = {},
): Fake {
  const { display = 'granted', exact = 'granted', overrides = {} } = options;
  const calls: Fake['calls'] = [];
  const handlers = new Map<string, () => void>();
  function record(name: keyof LocalNotificationsNative, result: unknown) {
    return async (args?: unknown) => {
      calls.push({ name, args });
      const override = overrides[name];
      return override ? override() : result;
    };
  }
  const native = {
    checkPermissions: record('checkPermissions', { display }),
    requestPermissions: record('requestPermissions', { display }),
    checkExactNotificationSetting: record('checkExactNotificationSetting', { exact_alarm: exact }),
    changeExactNotificationSetting: record('changeExactNotificationSetting', {
      exact_alarm: exact,
    }),
    createChannel: record('createChannel', undefined),
    schedule: record('schedule', { notifications: [{ id: REST_ALERT_ID }] }),
    cancel: record('cancel', undefined),
    removeDeliveredNotificationsById: record('removeDeliveredNotificationsById', undefined),
    addListener: async (eventName: string, listener: () => void) => {
      calls.push({ name: 'addListener', args: eventName });
      handlers.set(eventName, listener);
      return {
        remove: async () => {
          calls.push({ name: 'removeListener', args: eventName });
          handlers.delete(eventName);
        },
      };
    },
  } as unknown as LocalNotificationsNative;
  return {
    native,
    calls,
    names: () => calls.map((call) => call.name),
    of: (name) => calls.filter((call) => call.name === name).map((call) => call.args),
  };
}

function adapter(fake: Fake, available = true) {
  return createAndroidRestAlerts(fake.native, { now: () => NOW, available: () => available });
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the Android rest alert adapter, scheduling', () => {
  it('schedules one notification at endsAt on the fixed id and channel, after one cancel', async () => {
    const fake = fakeNative();
    const result = await adapter(fake).schedule(ENDS_AT, 'Rest over', 'Bench press · 2:00 rest');

    expect(result).toBe('native');
    expect(fake.of('schedule')).toHaveLength(1);
    expect(fake.of('schedule')[0]).toEqual({
      notifications: [
        {
          id: 3201,
          title: 'Rest over',
          body: 'Bench press · 2:00 rest',
          channelId: 'rest-timer-v1',
          schedule: { at: new Date(ENDS_AT), allowWhileIdle: true },
          isExactNotification: true,
          autoCancel: true,
        },
      ],
    });
    expect(REST_ALERT_ID).toBe(3201);
    expect(REST_CHANNEL_ID).toBe('rest-timer-v1');
    expect(fake.of('cancel')).toEqual([{ notifications: [{ id: 3201 }] }]);
    expect(fake.names().indexOf('cancel')).toBeLessThan(fake.names().indexOf('schedule'));
  });

  it('creates the channel once, before the first schedule, across two schedules', async () => {
    const fake = fakeNative();
    const port = adapter(fake);
    await port.schedule(ENDS_AT, 'Rest over', 'a');
    await port.schedule(ENDS_AT + 30_000, 'Rest over', 'b');

    expect(fake.of('createChannel')).toEqual([
      {
        id: 'rest-timer-v1',
        name: 'Rest timer',
        description: 'Alert when a rest ends.',
        importance: 4,
        vibration: true,
        sound: 'rest_silent.wav',
      },
    ]);
    expect(fake.names().indexOf('createChannel')).toBeLessThan(fake.names().indexOf('schedule'));
    expect(fake.of('schedule')).toHaveLength(2);
  });

  it('removes the pending and the delivered notification on cancel', async () => {
    const fake = fakeNative();
    await adapter(fake).cancel();

    expect(fake.of('cancel')).toEqual([{ notifications: [{ id: 3201 }] }]);
    expect(fake.of('removeDeliveredNotificationsById')).toEqual([{ ids: [3201] }]);
  });
});

describe('the Android rest alert adapter, guards (T-03-12, T-03-14)', () => {
  for (const display of ['prompt', 'prompt-with-rationale', 'denied'] as const) {
    it(`schedules nothing and asks nothing when notifications are '${display}'`, async () => {
      const fake = fakeNative({ display });
      const result = await adapter(fake).schedule(ENDS_AT, 'Rest over', 'body');

      expect(result).toBe('none');
      expect(fake.of('schedule')).toHaveLength(0);
      expect(fake.of('requestPermissions')).toHaveLength(0);
      expect(fake.of('changeExactNotificationSetting')).toHaveLength(0);
    });
  }

  it('schedules inexact, without opening the exact-alarm screen, when exact alarms are denied', async () => {
    const fake = fakeNative({ exact: 'denied' });
    const result = await adapter(fake).schedule(ENDS_AT, 'Rest over', 'body');

    expect(result).toBe('native');
    const [{ notifications }] = fake.of('schedule') as [
      { notifications: { isExactNotification: boolean }[] },
    ];
    expect(notifications[0]?.isExactNotification).toBe(false);
    expect(fake.of('changeExactNotificationSetting')).toHaveLength(0);
  });

  it('schedules nothing for an end within one second of now or earlier', async () => {
    const fake = fakeNative();
    const port = adapter(fake);

    expect(await port.schedule(NOW + 1000, 'Rest over', 'body')).toBe('none');
    expect(await port.schedule(NOW - 5000, 'Rest over', 'body')).toBe('none');
    expect(fake.of('schedule')).toHaveLength(0);
    expect(await port.schedule(NOW + 1001, 'Rest over', 'body')).toBe('native');
  });

  it('cancels the pending alert before an end within one second of now declines to schedule (WR-01)', async () => {
    const fake = fakeNative();

    expect(await adapter(fake).schedule(NOW + 500, 'Rest over', 'body')).toBe('none');
    expect(fake.of('cancel')).toEqual([{ notifications: [{ id: 3201 }] }]);
    expect(fake.of('schedule')).toHaveLength(0);
  });

  for (const display of ['prompt', 'prompt-with-rationale', 'denied'] as const) {
    it(`cancels the pending alert before declining to schedule when notifications are '${display}' (WR-01)`, async () => {
      const fake = fakeNative({ display });

      expect(await adapter(fake).schedule(ENDS_AT, 'Rest over', 'body')).toBe('none');
      expect(fake.of('cancel')).toEqual([{ notifications: [{ id: 3201 }] }]);
      expect(fake.names().indexOf('cancel')).toBeLessThan(fake.names().indexOf('checkPermissions'));
    });
  }

  it('cancels the pending alert when a permission check rejects before the schedule (WR-01)', async () => {
    const fake = fakeNative({
      overrides: { checkExactNotificationSetting: () => Promise.reject(new Error('x')) },
    });

    expect(await adapter(fake).schedule(ENDS_AT, 'Rest over', 'body')).toBe('none');
    expect(fake.of('cancel')).toEqual([{ notifications: [{ id: 3201 }] }]);
    expect(fake.of('schedule')).toHaveLength(0);
  });

  it('still schedules when the cancel itself rejects', async () => {
    const fake = fakeNative({ overrides: { cancel: () => Promise.reject(new Error('x')) } });

    expect(await adapter(fake).schedule(ENDS_AT, 'Rest over', 'body')).toBe('native');
    expect(fake.of('schedule')).toHaveLength(1);
  });

  it('returns none, without throwing, when schedule rejects (UNIMPLEMENTED before the install)', async () => {
    const fake = fakeNative({
      overrides: {
        schedule: () => Promise.reject(Object.assign(new Error('x'), { code: 'UNIMPLEMENTED' })),
      },
    });

    await expect(adapter(fake).schedule(ENDS_AT, 'Rest over', 'body')).resolves.toBe('none');
  });

  it('resolves when cancel rejects, and still removes the delivered notification', async () => {
    const fake = fakeNative({ overrides: { cancel: () => Promise.reject(new Error('x')) } });

    await expect(adapter(fake).cancel()).resolves.toBeUndefined();
    expect(fake.of('removeDeliveredNotificationsById')).toHaveLength(1);
  });

  it('logs only the error name, once', async () => {
    const warn = vi.mocked(console.warn);
    const fake = fakeNative({
      overrides: { schedule: () => Promise.reject(new TypeError('secret detail')) },
    });
    const port = adapter(fake);
    await port.schedule(ENDS_AT, 'Rest over', 'body');
    await port.schedule(ENDS_AT, 'Rest over', 'body');

    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret detail');
  });

  it('reports unavailable and schedules nothing when the plugin is not available', async () => {
    const fake = fakeNative();
    const port = adapter(fake, false);

    expect(await port.status()).toEqual({ display: 'unavailable', exact: 'unavailable' });
    expect(await port.schedule(ENDS_AT, 'Rest over', 'body')).toBe('none');
    expect(await port.requestPermission()).toBe('unavailable');
    expect(fake.calls).toHaveLength(0);
  });

  it('maps permission and exact-alarm state in status', async () => {
    const fake = fakeNative({ display: 'prompt-with-rationale', exact: 'denied' });

    expect(await adapter(fake).status()).toEqual({
      display: 'prompt-with-rationale',
      exact: 'denied',
    });
  });

  it('registers the tap listener by event name and removes it with the returned function', async () => {
    const fake = fakeNative();
    const handler = vi.fn();
    const remove = await adapter(fake).onTap(handler);

    expect(fake.of('addListener')).toEqual(['localNotificationActionPerformed']);
    remove();
    await Promise.resolve();
    expect(fake.of('removeListener')).toEqual(['localNotificationActionPerformed']);
  });
});

interface WebHarness {
  port: ReturnType<typeof createWebRestAlerts>;
  shown: { title: string; options: unknown }[];
  timers: Map<number, { fn: () => void; ms: number }>;
  setPermission(permission: NotificationPermission): void;
  setVisibility(state: 'visible' | 'hidden'): void;
  requestPermission: ReturnType<typeof vi.fn>;
}

function webHarness(options: { notification?: boolean; serviceWorker?: boolean } = {}): WebHarness {
  const { notification = true, serviceWorker = true } = options;
  const shown: WebHarness['shown'] = [];
  const timers = new Map<number, { fn: () => void; ms: number }>();
  let nextId = 1;
  let permission: NotificationPermission = 'granted';
  let visibility: 'visible' | 'hidden' = 'hidden';
  const requestPermission = vi.fn(async () => permission);
  const port = createWebRestAlerts({
    now: () => NOW,
    setTimer: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimer: (handle) => {
      timers.delete(handle as number);
    },
    getNotification: () =>
      notification
        ? {
            get permission() {
              return permission;
            },
            requestPermission,
          }
        : undefined,
    getDocument: () => ({ visibilityState: visibility }),
    getServiceWorker: () =>
      serviceWorker
        ? {
            ready: Promise.resolve({
              showNotification: async (title: string, notificationOptions?: unknown) => {
                shown.push({ title, options: notificationOptions });
              },
            }),
          }
        : undefined,
  });
  return {
    port,
    shown,
    timers,
    setPermission: (next) => {
      permission = next;
    },
    setVisibility: (next) => {
      visibility = next;
    },
    requestPermission,
  };
}

/** The delays of the armed timers as one string, so a failing diff stays on one line. */
function delays(harness: WebHarness): string {
  return [...harness.timers.values()].map((timer) => timer.ms).join(',');
}

async function fireAll(harness: WebHarness) {
  for (const { fn } of [...harness.timers.values()]) fn();
  // Let the async notification callback settle.
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('the web rest alert adapter', () => {
  it('reports unavailable without a Notification API', async () => {
    const harness = webHarness({ notification: false });

    const status = await harness.port.status();
    expect(status.display).toBe('unavailable');
    expect(status.exact).toBe('granted');
  });

  it("maps Notification.permission 'default' to 'prompt' and keeps the others", async () => {
    const harness = webHarness();
    harness.setPermission('default');
    expect((await harness.port.status()).display).toBe('prompt');
    harness.setPermission('denied');
    expect((await harness.port.status()).display).toBe('denied');
    harness.setPermission('granted');
    const granted = await harness.port.status();
    expect(granted.display).toBe('granted');
    expect(granted.exact).toBe('granted');
  });

  it('asks for permission only through requestPermission', async () => {
    const harness = webHarness();
    harness.setPermission('default');
    await harness.port.schedule(ENDS_AT, 'Rest over', 'body');
    expect(harness.requestPermission).not.toHaveBeenCalled();

    await harness.port.requestPermission();
    expect(harness.requestPermission).toHaveBeenCalledTimes(1);
  });

  it('schedule returns none and shows a service-worker notification at endsAt when hidden', async () => {
    const harness = webHarness();
    harness.setVisibility('hidden');

    expect(await harness.port.schedule(ENDS_AT, 'Rest over', 'Bench press · 2:00 rest')).toBe(
      'none',
    );
    expect(delays(harness)).toBe('120000');
    await fireAll(harness);

    expect(harness.shown).toEqual([
      { title: 'Rest over', options: { body: 'Bench press · 2:00 rest', tag: 'rest-timer' } },
    ]);
  });

  it('shows nothing at endsAt while the document is visible', async () => {
    const harness = webHarness();
    harness.setVisibility('visible');
    await harness.port.schedule(ENDS_AT, 'Rest over', 'body');
    await fireAll(harness);

    expect(harness.shown).toHaveLength(0);
  });

  it('shows nothing at endsAt without granted permission', async () => {
    const harness = webHarness();
    harness.setPermission('denied');
    await harness.port.schedule(ENDS_AT, 'Rest over', 'body');
    await fireAll(harness);

    expect(harness.shown).toHaveLength(0);
  });

  it('cancel before endsAt prevents the notification', async () => {
    const harness = webHarness();
    await harness.port.schedule(ENDS_AT, 'Rest over', 'body');
    await harness.port.cancel();

    expect(harness.timers.size).toBe(0);
    await fireAll(harness);
    expect(harness.shown).toHaveLength(0);
  });

  it('a second schedule replaces the first timer', async () => {
    const harness = webHarness();
    await harness.port.schedule(ENDS_AT, 'Rest over', 'first');
    await harness.port.schedule(ENDS_AT + 30_000, 'Rest over', 'second');

    expect(delays(harness)).toBe('150000');
    await fireAll(harness);
    expect(harness.shown.map((entry) => entry.options)).toEqual([
      { body: 'second', tag: 'rest-timer' },
    ]);
  });

  it('swallows a failing service worker and arms nothing for a past end', async () => {
    const harness = webHarness({ serviceWorker: false });
    await harness.port.schedule(ENDS_AT, 'Rest over', 'body');
    await expect(fireAll(harness)).resolves.toBeUndefined();

    const past = webHarness();
    await past.port.schedule(NOW - 1, 'Rest over', 'body');
    expect(past.timers.size).toBe(0);
  });

  it('resolves the exact-alarm action and the tap registration as no-ops', async () => {
    const harness = webHarness();

    await expect(harness.port.openExactAlarmSettings()).resolves.toBeUndefined();
    const remove = await harness.port.onTap(() => {});
    expect(remove()).toBeUndefined();
  });
});

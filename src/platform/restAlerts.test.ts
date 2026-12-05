import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAndroidRestAlerts,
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

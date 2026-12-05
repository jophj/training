import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createLegacyRestAlertCleanup,
  type LegacyRestAlertNative,
  REST_ALERT_ID,
  REST_CHANNEL_ID,
} from './restAlerts';

function fakeNative() {
  return {
    cancel: vi.fn<LegacyRestAlertNative['cancel']>().mockResolvedValue(undefined),
    removeDeliveredNotificationsById: vi
      .fn<LegacyRestAlertNative['removeDeliveredNotificationsById']>()
      .mockResolvedValue(undefined),
    deleteChannel: vi.fn<LegacyRestAlertNative['deleteChannel']>().mockResolvedValue(undefined),
  } satisfies LegacyRestAlertNative;
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the legacy rest alert cleanup', () => {
  it('keeps the ids 0.3.0 used', () => {
    expect(REST_ALERT_ID).toBe(3201);
    expect(REST_CHANNEL_ID).toBe('rest-timer-v1');
  });

  it('makes no native call where the plugin is not available', async () => {
    const native = fakeNative();
    await expect(
      createLegacyRestAlertCleanup(native, { available: () => false })(),
    ).resolves.toBeUndefined();

    expect(native.cancel).not.toHaveBeenCalled();
    expect(native.removeDeliveredNotificationsById).not.toHaveBeenCalled();
    expect(native.deleteChannel).not.toHaveBeenCalled();
  });

  it('cancels the pending alert, removes the delivered one and deletes the channel', async () => {
    const native = fakeNative();
    await createLegacyRestAlertCleanup(native, { available: () => true })();

    expect(native.cancel).toHaveBeenCalledWith({ notifications: [{ id: 3201 }] });
    expect(native.removeDeliveredNotificationsById).toHaveBeenCalledWith({ ids: [3201] });
    expect(native.deleteChannel).toHaveBeenCalledWith({ id: 'rest-timer-v1' });
    expect(warn).not.toHaveBeenCalled();
  });

  it('runs the three calls one after another, in that order', async () => {
    const order: string[] = [];
    const native = fakeNative();
    native.cancel.mockImplementation(async () => {
      order.push('cancel');
    });
    native.removeDeliveredNotificationsById.mockImplementation(async () => {
      order.push('removeDelivered');
    });
    native.deleteChannel.mockImplementation(async () => {
      order.push('deleteChannel');
    });

    await createLegacyRestAlertCleanup(native, { available: () => true })();

    expect(order).toEqual(['cancel', 'removeDelivered', 'deleteChannel']);
  });

  it.each([['cancel'], ['removeDeliveredNotificationsById'], ['deleteChannel']] as const)(
    'still runs the other two and resolves when %s rejects',
    async (method) => {
      const native = fakeNative();
      native[method].mockRejectedValue(
        Object.assign(new Error('secret detail'), { name: 'UnimplementedError' }),
      );

      await expect(
        createLegacyRestAlertCleanup(native, { available: () => true })(),
      ).resolves.toBeUndefined();

      expect(native.cancel).toHaveBeenCalledTimes(1);
      expect(native.removeDeliveredNotificationsById).toHaveBeenCalledTimes(1);
      expect(native.deleteChannel).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[1]).toBe('UnimplementedError');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('secret detail');
    },
  );

  it.each([['cancel'], ['removeDeliveredNotificationsById'], ['deleteChannel']] as const)(
    'still runs the other two and resolves when %s throws synchronously',
    async (method) => {
      const native = fakeNative();
      native[method].mockImplementation(() => {
        throw new TypeError('secret detail');
      });

      await expect(
        createLegacyRestAlertCleanup(native, { available: () => true })(),
      ).resolves.toBeUndefined();

      expect(native.cancel).toHaveBeenCalledTimes(1);
      expect(native.removeDeliveredNotificationsById).toHaveBeenCalledTimes(1);
      expect(native.deleteChannel).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[1]).toBe('TypeError');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('secret detail');
    },
  );
});

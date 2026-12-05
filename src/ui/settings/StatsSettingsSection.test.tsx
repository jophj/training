// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { dispatchBack } from '../../platform/backButton';
import { settingsCopy } from '../copy/settings';
import { Settings } from '../screens/Settings';
import { render } from '../test/render';

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

const copy = settingsCopy.stats;

async function clearStatsRows() {
  await db.settings.bulkDelete(['weeklySessionTarget', 'hardSetMaxRirHalves']);
}

describe('Settings Stats section', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    window.location.hash = '#/settings';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearStatsRows();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await clearStatsRows();
  });

  it('raises the weekly target from 3 to 4 end to end and requests the backup', async () => {
    render(<Settings />);
    expect(await screen.findByText(copy.targetValue(3))).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: copy.targetName(3) }));
    fireEvent.click(await screen.findByRole('button', { name: copy.targetSheet.raise }));
    fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.save }));

    expect(await screen.findByText(copy.targetValue(4))).toBeTruthy();
    expect((await db.settings.get('weeklySessionTarget'))?.value).toBe(4);
    expect(await screen.findByText(copy.targetSheet.saved(4))).toBeTruthy();
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('settings-change');
  });

  describe('sheets', () => {
    const raiseTarget = () => screen.getByRole('button', { name: copy.targetSheet.raise });
    const lowerTarget = () => screen.getByRole('button', { name: copy.targetSheet.lower });
    const raiseThreshold = () => screen.getByRole('button', { name: copy.thresholdSheet.raise });
    const lowerThreshold = () => screen.getByRole('button', { name: copy.thresholdSheet.lower });
    const isDisabled = (element: HTMLElement) => (element as HTMLButtonElement).disabled;

    async function openTarget(now: number) {
      const opener = await screen.findByRole('button', { name: copy.targetName(now) });
      fireEvent.click(opener);
      await screen.findByRole('button', { name: copy.targetSheet.save });
      return opener;
    }

    async function openThreshold(nowText: string) {
      const opener = await screen.findByRole('button', { name: copy.thresholdName(nowText) });
      fireEvent.click(opener);
      await screen.findByRole('button', { name: copy.thresholdSheet.save });
      return opener;
    }

    async function sheetGone() {
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: copy.targetSheet.save })).toBeNull(),
      );
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: copy.thresholdSheet.save })).toBeNull(),
      );
    }

    it('target sheet: Lower is disabled at 1 and Raise at 14, each step is announced', async () => {
      await db.settings.put({ key: 'weeklySessionTarget', value: 1 });
      render(<Settings />);
      await openTarget(1);

      expect(isDisabled(lowerTarget())).toBe(true);
      expect(isDisabled(raiseTarget())).toBe(false);
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(1))).toBeTruthy();

      fireEvent.click(raiseTarget());
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(2))).toBeTruthy();
      expect(isDisabled(lowerTarget())).toBe(false);

      fireEvent.click(lowerTarget());
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(1))).toBeTruthy();
      expect(isDisabled(lowerTarget())).toBe(true);
    });

    it('target sheet: Raise is disabled at 14', async () => {
      await db.settings.put({ key: 'weeklySessionTarget', value: 14 });
      render(<Settings />);
      await openTarget(14);

      expect(isDisabled(raiseTarget())).toBe(true);
      expect(isDisabled(lowerTarget())).toBe(false);
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(14))).toBeTruthy();
    });

    it('threshold sheet: one Raise from RIR 3 shows 3.5, Save stores 7 and announces it', async () => {
      render(<Settings />);
      await openThreshold('3');

      fireEvent.click(raiseThreshold());
      expect(await screen.findByText('3.5')).toBeTruthy();
      expect(await screen.findByText(copy.thresholdSheet.valueAnnouncement('3.5'))).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: copy.thresholdSheet.save }));

      expect(await screen.findByText(copy.thresholdSheet.saved('3.5'))).toBeTruthy();
      expect((await db.settings.get('hardSetMaxRirHalves'))?.value).toBe(7);
      expect(await screen.findByRole('button', { name: copy.thresholdName('3.5') })).toHaveProperty(
        'textContent',
        copy.thresholdValue('3.5'),
      );
      expect(requestBackup).toHaveBeenCalledTimes(1);
    });

    it('threshold sheet: Lower is disabled at 0 and Raise at 5', async () => {
      await db.settings.put({ key: 'hardSetMaxRirHalves', value: 0 });
      render(<Settings />);
      await openThreshold('0');
      expect(isDisabled(lowerThreshold())).toBe(true);
      expect(isDisabled(raiseThreshold())).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.close }));
      await sheetGone();

      await db.settings.put({ key: 'hardSetMaxRirHalves', value: 10 });
      await openThreshold('5');
      expect(isDisabled(raiseThreshold())).toBe(true);
      expect(isDisabled(lowerThreshold())).toBe(false);
    });

    it('Save with the value unchanged closes without a write or a backup', async () => {
      render(<Settings />);
      await openTarget(3);
      const put = vi.spyOn(db.settings, 'put');

      fireEvent.click(raiseTarget());
      fireEvent.click(lowerTarget());
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.save }));

      await sheetGone();
      expect(put).not.toHaveBeenCalled();
      expect(requestBackup).not.toHaveBeenCalled();
      expect(await db.settings.get('weeklySessionTarget')).toBeUndefined();
    });

    it('Close without saving closes without a write or a backup', async () => {
      render(<Settings />);
      await openTarget(3);

      fireEvent.click(raiseTarget());
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.close }));

      await sheetGone();
      expect(await db.settings.get('weeklySessionTarget')).toBeUndefined();
      expect(requestBackup).not.toHaveBeenCalled();
      expect(await screen.findByText(copy.targetValue(3))).toBeTruthy();
    });

    it('Android Back closes the sheet without a write or a backup', async () => {
      render(<Settings />);
      await openThreshold('3');

      fireEvent.click(raiseThreshold());
      expect(dispatchBack({ path: '/settings', canGoBack: true })).toBe('closed');

      await sheetGone();
      expect(await db.settings.get('hardSetMaxRirHalves')).toBeUndefined();
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('a failed write keeps the sheet open with the chosen value and an alert', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(db.settings, 'put').mockRejectedValue(new DOMException('x', 'QuotaExceededError'));
      render(<Settings />);
      await openTarget(3);

      fireEvent.click(raiseTarget());
      fireEvent.click(raiseTarget());
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.save }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(copy.targetSheet.failed);
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(5))).toBeTruthy();
      expect(screen.getByRole('button', { name: copy.targetSheet.save })).toBeTruthy();
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('returns focus to the button that opened the sheet after a save', async () => {
      render(<Settings />);
      const opener = await openThreshold('3');

      fireEvent.click(raiseThreshold());
      fireEvent.click(screen.getByRole('button', { name: copy.thresholdSheet.save }));

      await sheetGone();
      await waitFor(() => expect(document.activeElement).toBe(opener));
    });

    it('a stored junk target reads as 3 / week and the sheet opens at 3', async () => {
      await db.settings.put({ key: 'weeklySessionTarget', value: 'abc' });
      render(<Settings />);
      expect(await screen.findByText(copy.targetValue(3))).toBeTruthy();

      await openTarget(3);
      expect(await screen.findByText(copy.targetSheet.valueAnnouncement(3))).toBeTruthy();
    });

    it('saving 4 and then 5 leaves 5', async () => {
      render(<Settings />);
      await openTarget(3);
      fireEvent.click(raiseTarget());
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.save }));
      await sheetGone();

      await openTarget(4);
      fireEvent.click(raiseTarget());
      fireEvent.click(screen.getByRole('button', { name: copy.targetSheet.save }));
      await sheetGone();

      expect(await screen.findByText(copy.targetValue(5))).toBeTruthy();
      expect((await db.settings.get('weeklySessionTarget'))?.value).toBe(5);
    });
  });
});

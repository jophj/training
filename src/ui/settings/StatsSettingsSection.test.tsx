// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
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
});

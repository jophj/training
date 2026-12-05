// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { bodyweightCopy, formatEntryDate } from '../copy/bodyweight';
import { settingsCopy } from '../copy/settings';
import { Settings } from '../screens/Settings';
import { render } from '../test/render';

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

async function openSheetAndType(buttonName: string, value: string) {
  fireEvent.click(await screen.findByRole('button', { name: buttonName }));
  const input = (await screen.findByRole('textbox', {
    name: bodyweightCopy.sheet.field,
  })) as HTMLInputElement;
  fireEvent.change(input, { target: { value } });
  return input;
}

describe('Settings Bodyweight section', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    window.location.hash = '#/settings';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.bodyweights.clear();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await db.bodyweights.clear();
  });

  it('shows the Bodyweight section after Session with Not set and an Enter button', async () => {
    render(<Settings />);

    const headings = (await screen.findAllByRole('heading', { level: 2 })).map(
      (heading) => heading.textContent,
    );
    expect(headings.indexOf(bodyweightCopy.section)).toBe(
      headings.indexOf(settingsCopy.session.heading) + 1,
    );
    expect(await screen.findByText(bodyweightCopy.notSet)).toBeTruthy();
    expect(screen.getByRole('button', { name: bodyweightCopy.enterLabel })).toBeTruthy();
  });

  it('Save with 82,4 shows 82.4 kg and today as Latest and requests the backup', async () => {
    render(<Settings />);
    await openSheetAndType(bodyweightCopy.enterLabel, '82,4');

    fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.sheet.save }));

    const today = formatEntryDate(Date.now());
    expect(await screen.findByText(bodyweightCopy.latestValue('82.4', today))).toBeTruthy();
    expect(requestBackup).toHaveBeenCalledWith('settings-change');
    expect(screen.getByRole('button', { name: bodyweightCopy.updateLabel })).toBeTruthy();
    const rows = await db.bodyweights.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.weightCentikg).toBe(8240);
  });
});

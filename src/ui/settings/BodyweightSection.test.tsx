// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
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

  describe('recent entries and delete', () => {
    const DAY = 24 * 60 * 60_000;

    async function seed(count: number) {
      const base = Date.now();
      await db.bodyweights.bulkPut(
        Array.from({ length: count }, (_, index) => ({
          id: `bw${index}`,
          measuredAt: base - index * DAY,
          weightCentikg: 8000 + index * 100,
        })),
      );
      return base;
    }

    it('shows No bodyweight entries. under Recent entries when there are none', async () => {
      render(<Settings />);
      expect(await screen.findByText(bodyweightCopy.recent)).toBeTruthy();
      expect(await screen.findByText(bodyweightCopy.empty)).toBeTruthy();
    });

    it('lists at most the 5 newest entries with a delete button each', async () => {
      const base = await seed(6);
      render(<Settings />);

      const buttons = await screen.findAllByRole('button', { name: /^Delete .* kg entry from / });
      expect(buttons).toHaveLength(5);
      expect(buttons[0]?.getAttribute('aria-label')).toBe(
        bodyweightCopy.deleteLabel('80', formatEntryDate(base)),
      );
      expect(screen.queryByText(bodyweightCopy.empty)).toBeNull();
      expect(screen.queryByText(bodyweightCopy.entryKg('85'))).toBeNull();
    });

    it('Keep entry closes the dialog and keeps the row', async () => {
      const base = await seed(2);
      render(<Settings />);
      fireEvent.click(
        await screen.findByRole('button', {
          name: bodyweightCopy.deleteLabel('80', formatEntryDate(base)),
        }),
      );

      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText(bodyweightCopy.deleteDialog.title)).toBeTruthy();
      expect(
        within(dialog).getByText(bodyweightCopy.deleteDialog.body('80', formatEntryDate(base))),
      ).toBeTruthy();
      fireEvent.click(
        within(dialog).getByRole('button', { name: bodyweightCopy.deleteDialog.keep }),
      );

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(await db.bodyweights.count()).toBe(2);
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('Delete entry removes the row, updates Latest and requests the backup', async () => {
      const base = await seed(2);
      render(<Settings />);
      fireEvent.click(
        await screen.findByRole('button', {
          name: bodyweightCopy.deleteLabel('80', formatEntryDate(base)),
        }),
      );

      const dialog = await screen.findByRole('alertdialog');
      fireEvent.click(
        within(dialog).getByRole('button', { name: bodyweightCopy.deleteDialog.confirm }),
      );

      await waitFor(async () => expect(await db.bodyweights.count()).toBe(1));
      await waitFor(() => expect(requestBackup).toHaveBeenCalledWith('settings-change'));
      expect(
        await screen.findByText(bodyweightCopy.latestValue('81', formatEntryDate(base - DAY))),
      ).toBeTruthy();
    });

    it('Save with 25 shows the range message, keeps the sheet open and writes nothing', async () => {
      render(<Settings />);
      await openSheetAndType(bodyweightCopy.enterLabel, '25');

      fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.sheet.save }));

      expect(await screen.findByText(bodyweightCopy.sheet.invalid)).toBeTruthy();
      expect(screen.getByRole('textbox', { name: bodyweightCopy.sheet.field })).toBeTruthy();
      expect(await db.bodyweights.count()).toBe(0);
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('a failed write shows the failure text and keeps the input', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(db.bodyweights, 'add').mockRejectedValue(new Error('boom'));
      render(<Settings />);
      const input = await openSheetAndType(bodyweightCopy.enterLabel, '82.4');

      fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.sheet.save }));

      expect(await screen.findByText(bodyweightCopy.sheet.failed)).toBeTruthy();
      expect(
        (screen.getByRole('textbox', { name: bodyweightCopy.sheet.field }) as HTMLInputElement)
          .value,
      ).toBe(input.value);
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('Close without saving writes nothing and closes the sheet', async () => {
      render(<Settings />);
      await openSheetAndType(bodyweightCopy.enterLabel, '82.4');

      fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.sheet.close }));

      await waitFor(() =>
        expect(screen.queryByRole('textbox', { name: bodyweightCopy.sheet.field })).toBeNull(),
      );
      expect(await db.bodyweights.count()).toBe(0);
      expect(requestBackup).not.toHaveBeenCalled();
    });

    it('prefills the sheet with the latest value', async () => {
      await seed(1);
      render(<Settings />);
      fireEvent.click(await screen.findByRole('button', { name: bodyweightCopy.updateLabel }));

      const input = (await screen.findByRole('textbox', {
        name: bodyweightCopy.sheet.field,
      })) as HTMLInputElement;
      expect(input.value).toBe('80');
    });
  });
});

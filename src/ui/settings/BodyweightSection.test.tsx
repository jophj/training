// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { BODYWEIGHT_SETTING_KEY } from '../../db/settingsRepo';
import { bodyweightCopy } from '../copy/bodyweight';
import { settingsCopy } from '../copy/settings';
import { Settings } from '../screens/Settings';
import { render } from '../test/render';

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

async function typeBodyweight(value: string) {
  const input = (await screen.findByRole('textbox', {
    name: bodyweightCopy.field,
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
    await db.settings.delete(BODYWEIGHT_SETTING_KEY);
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = '#/';
    await db.settings.delete(BODYWEIGHT_SETTING_KEY);
  });

  it('shows the Bodyweight section after Session with an empty field', async () => {
    render(<Settings />);

    const headings = (await screen.findAllByRole('heading', { level: 2 })).map(
      (heading) => heading.textContent,
    );
    expect(headings.indexOf(bodyweightCopy.section)).toBe(
      headings.indexOf(settingsCopy.session.heading) + 1,
    );
    const input = (await screen.findByRole('textbox', {
      name: bodyweightCopy.field,
    })) as HTMLInputElement;
    expect(input.value).toBe('');
    expect(screen.getByRole('button', { name: bodyweightCopy.saveLabel })).toBeTruthy();
  });

  it('has no entry list and no delete button', async () => {
    await db.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: 8000 });
    render(<Settings />);

    await screen.findByRole('textbox', { name: bodyweightCopy.field });
    expect(screen.queryByRole('button', { name: /^Delete / })).toBeNull();
    expect(screen.queryByText(/Recent entries/)).toBeNull();
  });

  it('Save with 82,4 stores 8240, shows 82.4 and requests the backup', async () => {
    render(<Settings />);
    await typeBodyweight('82,4');

    fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.saveLabel }));

    await waitFor(async () =>
      expect(await db.settings.get(BODYWEIGHT_SETTING_KEY)).toEqual({
        key: BODYWEIGHT_SETTING_KEY,
        value: 8240,
      }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole('textbox', { name: bodyweightCopy.field }) as HTMLInputElement).value,
      ).toBe('82.4'),
    );
    expect(requestBackup).toHaveBeenCalledWith('settings-change');
    expect(await db.settings.where('key').equals(BODYWEIGHT_SETTING_KEY).count()).toBe(1);
  });

  it.each(['abc', '25'])(
    'Save with %j shows the range message and writes nothing',
    async (value) => {
      render(<Settings />);
      await typeBodyweight(value);

      fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.saveLabel }));

      expect(await screen.findByText(bodyweightCopy.invalid)).toBeTruthy();
      expect(await db.settings.get(BODYWEIGHT_SETTING_KEY)).toBeUndefined();
      expect(requestBackup).not.toHaveBeenCalled();
    },
  );

  it('a failed write shows the failure text and keeps the input', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(db.settings, 'put').mockRejectedValue(new Error('boom'));
    render(<Settings />);
    const input = await typeBodyweight('82.4');

    fireEvent.click(screen.getByRole('button', { name: bodyweightCopy.saveLabel }));

    expect(await screen.findByText(bodyweightCopy.failed)).toBeTruthy();
    expect(
      (screen.getByRole('textbox', { name: bodyweightCopy.field }) as HTMLInputElement).value,
    ).toBe(input.value);
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('prefills the field with the stored value', async () => {
    await db.settings.put({ key: BODYWEIGHT_SETTING_KEY, value: 8000 });
    render(<Settings />);

    await waitFor(async () => {
      const input = (await screen.findByRole('textbox', {
        name: bodyweightCopy.field,
      })) as HTMLInputElement;
      expect(input.value).toBe('80');
    });
  });
});

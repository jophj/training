// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakePort, type FakePort } from '../../app/backup/fakePort';
import { db } from '../../db/schema';
import { backupName } from '../../domain/backup/names';
import { parseBackup } from '../../domain/backup/parse';
import { backupCopy } from '../copy/backup';
import { render } from '../test/render';

const holder = vi.hoisted(() => ({ port: null as unknown as FakePort }));

// The module under test talks to the platform port only through these delegates, so each test
// can swap in a fresh in-memory port.
vi.mock('../../platform/backupFolder', () => {
  const delegate =
    (name: keyof FakePort) =>
    (...args: unknown[]) =>
      (holder.port[name] as (...a: unknown[]) => unknown)(...args);
  return {
    backupFolder: {
      isSupported: delegate('isSupported'),
      pick: delegate('pick'),
      status: delegate('status'),
      write: delegate('write'),
      list: delegate('list'),
      remove: delegate('remove'),
      release: delegate('release'),
    },
  };
});

import { BackupSection } from './BackupSection';

const FOLDER = 'content://fake/tree/Training';

/** The value cell next to a label cell, as the UI contract describes (A4). */
function valueNextTo(label: string): string {
  const term = screen.getByText(label).closest('dt');
  return term?.nextElementSibling?.textContent ?? '';
}

/** Clicks the named button once it is enabled (the card disables it until the status read ends). */
async function clickWhenEnabled(name: string): Promise<void> {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(button);
}

describe('Settings Automatic backup section', () => {
  beforeEach(async () => {
    holder.port = createFakePort();
    await db.meta.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the backup as off with Choose until a folder is picked', async () => {
    render(<BackupSection />);

    expect(await screen.findByRole('button', { name: backupCopy.choose })).toBeTruthy();
    await waitFor(() => expect(valueNextTo(backupCopy.folderLabel)).toBe(backupCopy.folderOff));
    expect(valueNextTo(backupCopy.lastBackupLabel)).toBe(backupCopy.lastBackupNone);
    expect(screen.getByText(backupCopy.hint)).toBeTruthy();
    expect(screen.queryByText(backupCopy.failed)).toBeNull();
    expect(holder.port.names(FOLDER)).toEqual([]);
  });

  it('writes today’s file as soon as a folder is chosen and shows the folder and time', async () => {
    render(<BackupSection />);

    await clickWhenEnabled(backupCopy.choose);

    expect(await screen.findByRole('button', { name: backupCopy.change })).toBeTruthy();
    expect(screen.queryByRole('button', { name: backupCopy.choose })).toBeNull();
    await waitFor(() => expect(valueNextTo(backupCopy.folderLabel)).toBe('Training'));
    await waitFor(() =>
      expect(valueNextTo(backupCopy.lastBackupLabel)).toMatch(/^\d{1,2} \w{3} \d{4}, \d{2}:\d{2}$/),
    );
    expect(holder.port.names(FOLDER)).toEqual([backupName(new Date())]);
    const text = holder.port.read(FOLDER, backupName(new Date())) ?? '';
    expect(parseBackup(text).ok).toBe(true);
  });

  it('leaves everything as it was when the picker is dismissed', async () => {
    holder.port.setNextPick(null);
    render(<BackupSection />);

    await clickWhenEnabled(backupCopy.choose);

    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: backupCopy.choose }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    expect(valueNextTo(backupCopy.folderLabel)).toBe(backupCopy.folderOff);
    expect(await db.meta.get('backupFolderUri')).toBeUndefined();
    expect(screen.queryByText(backupCopy.failed)).toBeNull();
  });

  it('shows the neutral failure line when the first write fails, and keeps the folder', async () => {
    holder.port.failNextWrite();
    render(<BackupSection />);

    await clickWhenEnabled(backupCopy.choose);

    const status = await screen.findByRole('status');
    expect(status.textContent).toBe(backupCopy.failed);
    expect(screen.getByRole('button', { name: backupCopy.change })).toBeTruthy();
    expect(valueNextTo(backupCopy.lastBackupLabel)).toBe(backupCopy.lastBackupNone);
  });

  it('releases the previous folder grant on Change', async () => {
    render(<BackupSection />);
    await clickWhenEnabled(backupCopy.choose);
    await screen.findByRole('button', { name: backupCopy.change });

    holder.port.setNextPick({ uri: 'content://fake/tree/Other', name: 'Other' });
    await clickWhenEnabled(backupCopy.change);

    await waitFor(() => expect(valueNextTo(backupCopy.folderLabel)).toBe('Other'));
    expect(holder.port.released).toEqual([FOLDER]);
    expect((await db.meta.get('backupFolderUri'))?.value).toBe('content://fake/tree/Other');
  });

  it('shows the backup as off again when the permission is gone', async () => {
    const first = render(<BackupSection />);
    await clickWhenEnabled(backupCopy.choose);
    await screen.findByRole('button', { name: backupCopy.change });
    await waitFor(async () => expect(await db.meta.get('lastBackupAt')).toBeDefined());
    first.unmount();

    holder.port.dropPermission();
    render(<BackupSection />);

    expect(await screen.findByRole('button', { name: backupCopy.choose })).toBeTruthy();
    await waitFor(() => expect(valueNextTo(backupCopy.folderLabel)).toBe(backupCopy.folderOff));
    expect(await db.meta.get('backupFolderUri')).toBeUndefined();
    expect(await db.meta.get('backupFolderName')).toBeUndefined();
    // The last successful time is kept, and no error line is shown (D-02).
    expect(valueNextTo(backupCopy.lastBackupLabel)).not.toBe(backupCopy.lastBackupNone);
    expect(screen.queryByText(backupCopy.failed)).toBeNull();
  });

  it('renders empty values until the folder status has been read', async () => {
    await db.meta.bulkPut([
      { key: 'backupFolderUri', value: FOLDER },
      { key: 'backupFolderName', value: 'Training' },
    ]);
    let resolveStatus: (value: 'ok' | 'unavailable') => void = () => {};
    const statusRead = vi.fn(
      () =>
        new Promise<'ok' | 'unavailable'>((resolve) => {
          resolveStatus = resolve;
        }),
    );
    holder.port.status = statusRead;
    render(<BackupSection />);

    await waitFor(() => expect(statusRead).toHaveBeenCalled());
    expect(valueNextTo(backupCopy.folderLabel)).toBe('');
    expect(valueNextTo(backupCopy.lastBackupLabel)).toBe('');

    resolveStatus('ok');
    await waitFor(() => expect(valueNextTo(backupCopy.folderLabel)).toBe('Training'));
  });

  it('writes exactly once when a folder is chosen (the Settings-open check skips it)', async () => {
    const write = vi.spyOn(holder.port, 'write');
    const status = vi.spyOn(holder.port, 'status');
    render(<BackupSection />);

    await clickWhenEnabled(backupCopy.choose);
    await screen.findByRole('button', { name: backupCopy.change });
    await waitFor(async () => expect(await db.meta.get('lastBackupAt')).toBeDefined());

    expect(write).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
    expect(await db.meta.get('backupDirtySince')).toBeUndefined();
  });

  it('flushes a backup left pending when Settings opens', async () => {
    await holder.port.pick();
    await db.meta.bulkPut([
      { key: 'backupFolderUri', value: FOLDER },
      { key: 'backupFolderName', value: 'Training' },
      { key: 'backupDirtySince', value: 1 },
    ]);
    render(<BackupSection />);

    await waitFor(() => expect(holder.port.names(FOLDER)).toEqual([backupName(new Date())]));
    await waitFor(async () => expect(await db.meta.get('backupDirtySince')).toBeUndefined());
    expect(valueNextTo(backupCopy.folderLabel)).toBe('Training');
  });

  it('renders nothing on the web', () => {
    holder.port = createFakePort(false);
    render(<BackupSection />);

    expect(screen.queryByText(backupCopy.heading)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

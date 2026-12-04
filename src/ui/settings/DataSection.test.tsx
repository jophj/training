// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { dataCopy } from '../copy/data';
import { render } from '../test/render';

const saveExport = vi.fn();
vi.mock('../../platform/fileExport', () => ({
  saveExport: (...args: unknown[]) => saveExport(...args),
}));

const isNativePlatform = vi.fn(() => false);
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => isNativePlatform() } }));

const shareLastSnapshot = vi.fn();
vi.mock('../../platform/snapshotStore', () => ({
  writePreImportSnapshot: vi.fn(),
  shareLastSnapshot: (...args: unknown[]) => shareLastSnapshot(...args),
}));

// The import trigger reaches the backup folder plugin; this file covers Export only.
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(async () => {}),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

import { DataSection } from './DataSection';

describe('Settings Data section: Export', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    isNativePlatform.mockReturnValue(false);
  });

  it('exports once per tap while running, then names the file', async () => {
    let finish: (value: 'downloaded') => void = () => {};
    saveExport.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<DataSection />);

    fireEvent.click(screen.getByRole('button', { name: dataCopy.export.button }));
    const busyButton = await screen.findByRole('button', { name: dataCopy.export.running });
    expect((busyButton as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(busyButton);

    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1));
    const fileName = saveExport.mock.calls[0]?.[0] as string;
    expect(fileName).toMatch(/^training-export-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    const json = JSON.parse(saveExport.mock.calls[0]?.[1] as string) as { app: string };
    expect(json.app).toBe('training');

    finish('downloaded');
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(dataCopy.export.done(fileName)),
    );
    expect(screen.getByRole('button', { name: dataCopy.export.button })).toBeTruthy();
  });

  it('shows the cancelled line when the share sheet is closed', async () => {
    saveExport.mockResolvedValue('cancelled');
    render(<DataSection />);
    fireEvent.click(screen.getByRole('button', { name: dataCopy.export.button }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(dataCopy.export.cancelled),
    );
  });

  it('shows the failure line and lets the user try again', async () => {
    saveExport.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('downloaded');
    render(<DataSection />);
    fireEvent.click(screen.getByRole('button', { name: dataCopy.export.button }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe(dataCopy.export.failed),
    );

    fireEvent.click(screen.getByRole('button', { name: dataCopy.export.button }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toMatch(/^Exported training-export-/),
    );
  });
});

describe('Settings Data section: pre-import copy', () => {
  const savedAt = new Date(2026, 11, 4, 18, 42).getTime();

  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 0).getTime());
  });

  afterEach(async () => {
    cleanup();
    vi.clearAllMocks();
    isNativePlatform.mockReturnValue(false);
    await db.meta.bulkDelete(['lastSnapshotAt', 'lastSnapshotRef']);
  });

  async function recordPrivateSnapshot() {
    await db.meta.bulkPut([
      { key: 'lastSnapshotAt', value: savedAt },
      {
        key: 'lastSnapshotRef',
        value: { location: 'private', fileName: 'training-pre-import-x.json', folderName: null },
      },
    ]);
  }

  it('shows the absolute time and a Share button on Android for a private copy', async () => {
    isNativePlatform.mockReturnValue(true);
    await recordPrivateSnapshot();
    render(<DataSection />);

    expect(await screen.findByText('Pre-import copy: 4 Dec 2026, 18:42')).toBeTruthy();
    shareLastSnapshot.mockResolvedValue('shared');
    fireEvent.click(screen.getByRole('button', { name: dataCopy.preImport.share }));

    await waitFor(() => expect(shareLastSnapshot).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('pre-import-status')).toBeNull();
  });

  it('shows the neutral not-found line when the recorded file is gone', async () => {
    isNativePlatform.mockReturnValue(true);
    await recordPrivateSnapshot();
    shareLastSnapshot.mockResolvedValue('missing');
    render(<DataSection />);

    fireEvent.click(await screen.findByRole('button', { name: dataCopy.preImport.share }));

    await waitFor(() =>
      expect(screen.getByTestId('pre-import-status').textContent).toBe(dataCopy.preImport.notFound),
    );
  });

  it('shows no row on the web, where the snapshot is a download', async () => {
    await recordPrivateSnapshot();
    render(<DataSection />);
    await screen.findByRole('button', { name: dataCopy.export.button });

    expect(screen.queryByRole('button', { name: dataCopy.preImport.share })).toBeNull();
  });

  it('shows no row on Android when the last snapshot is not in app-private storage', async () => {
    isNativePlatform.mockReturnValue(true);
    await db.meta.bulkPut([
      { key: 'lastSnapshotAt', value: savedAt },
      {
        key: 'lastSnapshotRef',
        value: { location: 'folder', fileName: 'x.json', folderName: 'Training backups' },
      },
    ]);
    render(<DataSection />);
    await screen.findByRole('button', { name: dataCopy.export.button });

    expect(screen.queryByRole('button', { name: dataCopy.preImport.share })).toBeNull();
  });
});

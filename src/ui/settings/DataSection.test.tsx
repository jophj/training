// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { dataCopy } from '../copy/data';

const saveExport = vi.fn();
vi.mock('../../platform/fileExport', () => ({
  saveExport: (...args: unknown[]) => saveExport(...args),
}));

import { DataSection } from './DataSection';

describe('Settings Data section: Export', () => {
  beforeEach(async () => {
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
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

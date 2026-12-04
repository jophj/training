// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { DATA_TABLE_NAMES, db } from '../../db/schema';
import { formatDate } from '../../domain/time';
import { dataCopy } from '../copy/data';
import { render } from '../test/render';

const writePreImportSnapshot = vi.fn();
vi.mock('../../platform/snapshotStore', () => ({
  writePreImportSnapshot: (...args: unknown[]) => writePreImportSnapshot(...args),
}));

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

import { Settings } from '../screens/Settings';

// happy-dom makes import.meta.url an http URL, so the fixture is read relative to the repo root.
const sampleText = readFileSync(resolve(process.cwd(), 'fixtures/export-v1-sample.json'), 'utf8');
const sample = JSON.parse(sampleText) as { sessions: { startedAt: number }[] };
const lastStartedAt = Math.max(...sample.sessions.map((session) => session.startedAt));

function chooseFile(text: string, name = 'backup.json') {
  const input = screen.getByTestId('import-file-input');
  const file = new File([text], name, { type: 'application/json' });
  fireEvent.change(input, { target: { files: [file] } });
}

function settingsCount(label: string): string {
  const term = screen.getByText(label).closest('dt');
  if (!term) {
    throw new Error(`No term for ${label}`);
  }
  const definition = term.nextElementSibling;
  if (definition?.tagName !== 'DD') {
    throw new Error(`No definition for ${label}`);
  }
  return definition.textContent ?? '';
}

describe('Settings Data section: Import', () => {
  beforeEach(async () => {
    writePreImportSnapshot.mockResolvedValue(undefined);
    requestBackup.mockResolvedValue(undefined);
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(async () => {
    cleanup();
    vi.clearAllMocks();
    await db.transaction(
      'rw',
      DATA_TABLE_NAMES.map((name) => db[name]),
      async () => {
        for (const name of DATA_TABLE_NAMES) {
          await db[name].clear();
        }
      },
    );
  });

  it('shows the neutral summary, changes nothing until Confirm, then replaces the data', async () => {
    render(<Settings />);
    chooseFile(sampleText);

    const expectedSummary = dataCopy.import.fileSummary(2, formatDate(lastStartedAt), 0);
    expect(expectedSummary).toBe(
      `This file: 2 sessions, last ${formatDate(lastStartedAt)}. Current data: 0 sessions.`,
    );
    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(expectedSummary),
    );
    expect(await db.sessions.count()).toBe(0);
    expect(writePreImportSnapshot).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: dataCopy.import.confirm }));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(dataCopy.import.done(2)),
    );
    expect(writePreImportSnapshot).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledTimes(1);
    expect(requestBackup).toHaveBeenCalledWith('import');
    expect(await db.sessions.count()).toBe(2);
    await waitFor(() => expect(settingsCount('Sessions')).toBe('2'));
    expect(settingsCount('Sets')).toBe('6');
  });

  it('Keep current data leaves the data untouched and clears the summary', async () => {
    render(<Settings />);
    chooseFile(sampleText);
    await screen.findByRole('button', { name: dataCopy.import.confirm });

    fireEvent.click(screen.getByRole('button', { name: dataCopy.import.keep }));

    expect(screen.queryByRole('button', { name: dataCopy.import.confirm })).toBeNull();
    expect(screen.queryByRole('button', { name: dataCopy.import.keep })).toBeNull();
    expect(await db.sessions.count()).toBe(0);
    expect(writePreImportSnapshot).not.toHaveBeenCalled();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('refuses a file of another app with the neutral line and changes nothing', async () => {
    render(<Settings />);
    chooseFile(sampleText.replace('"app": "training"', '"app": "other"'));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(
        dataCopy.import.rejected.wrong_app,
      ),
    );
    expect(screen.queryByRole('button', { name: dataCopy.import.confirm })).toBeNull();
    expect(await db.sessions.count()).toBe(0);
    expect(writePreImportSnapshot).not.toHaveBeenCalled();
    expect(requestBackup).not.toHaveBeenCalled();
  });

  it('stops with the neutral line when the snapshot cannot be written', async () => {
    writePreImportSnapshot.mockRejectedValue(new Error('disk full'));
    render(<Settings />);
    chooseFile(sampleText);
    fireEvent.click(await screen.findByRole('button', { name: dataCopy.import.confirm }));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(dataCopy.import.stopped),
    );
    expect(await db.sessions.count()).toBe(0);
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { seedBundledExercises as SeedFn } from '../../app/commands/seedExercises';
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

// The real seed runs, behind a spy so a test can hold it open and see what the UI shows meanwhile.
const seedSpy = vi.fn();
vi.mock('../../app/commands/seedExercises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../app/commands/seedExercises')>();
  return {
    ...actual,
    seedBundledExercises: (...args: Parameters<typeof SeedFn>) => seedSpy(...args),
  };
});

import * as seedModule from '../../app/commands/seedExercises';
import { Settings } from '../screens/Settings';

// happy-dom makes import.meta.url an http URL, so the fixture is read relative to the repo root.
const sampleText = readFileSync(resolve(process.cwd(), 'fixtures/export-v1-sample.json'), 'utf8');
const sample = JSON.parse(sampleText) as { sessions: { startedAt: number }[] };
const lastStartedAt = Math.max(...sample.sessions.map((session) => session.startedAt));

async function chooseFile(text: string, name = 'backup.json') {
  // Settings shows its sections once the stored values are read.
  const input = await screen.findByTestId('import-file-input');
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
    const actual = await vi.importActual<typeof import('../../app/commands/seedExercises')>(
      '../../app/commands/seedExercises',
    );
    seedSpy.mockImplementation((database: Parameters<typeof SeedFn>[0]) =>
      actual.seedBundledExercises(database),
    );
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
    await chooseFile(sampleText);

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
    await chooseFile(sampleText);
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
    await chooseFile(sampleText.replace('"app": "training"', '"app": "other"'));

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
    await chooseFile(sampleText);
    fireEvent.click(await screen.findByRole('button', { name: dataCopy.import.confirm }));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(dataCopy.import.stopped),
    );
    expect(await db.sessions.count()).toBe(0);
    expect(requestBackup).not.toHaveBeenCalled();
  });
});

describe('Settings Data section: Import and the bundled catalogue (EXER-01)', () => {
  async function bundledCount(): Promise<number> {
    return db.exercises.where('source').equals('bundled').count();
  }

  beforeEach(async () => {
    const actual = await vi.importActual<typeof import('../../app/commands/seedExercises')>(
      '../../app/commands/seedExercises',
    );
    seedSpy.mockImplementation((database: Parameters<typeof SeedFn>[0]) =>
      actual.seedBundledExercises(database),
    );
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

  it('reseeds the bundled rows before the done line shows', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const actual = await vi.importActual<typeof import('../../app/commands/seedExercises')>(
      '../../app/commands/seedExercises',
    );
    seedSpy.mockImplementation(async (database: Parameters<typeof SeedFn>[0]) => {
      await gate;
      return actual.seedBundledExercises(database);
    });
    render(<Settings />);
    await chooseFile(sampleText);
    fireEvent.click(await screen.findByRole('button', { name: dataCopy.import.confirm }));

    // The data is replaced, the seed is waiting: no done line yet, no bundled rows yet.
    await waitFor(async () => expect(await db.sessions.count()).toBe(2));
    await expect.poll(() => seedSpy.mock.calls.length).toBe(1);
    expect(screen.getByTestId('import-status').textContent).not.toBe(dataCopy.import.done(2));
    expect(await bundledCount()).toBe(0);

    release();
    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(dataCopy.import.done(2)),
    );
    expect(await bundledCount()).toBe(739);
  });

  it('does not reseed after a rejected file', async () => {
    render(<Settings />);
    await chooseFile(sampleText.replace('"app": "training"', '"app": "other"'));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(
        dataCopy.import.rejected.wrong_app,
      ),
    );
    expect(seedSpy).not.toHaveBeenCalled();
  });

  it('does not reseed after a failed import', async () => {
    writePreImportSnapshot.mockRejectedValue(new Error('disk full'));
    render(<Settings />);
    await chooseFile(sampleText);
    fireEvent.click(await screen.findByRole('button', { name: dataCopy.import.confirm }));

    await waitFor(() =>
      expect(screen.getByTestId('import-status').textContent).toBe(dataCopy.import.stopped),
    );
    expect(seedSpy).not.toHaveBeenCalled();
  });

  it("counts only custom exercises under 'Custom exercises': 0 when fresh, 1 after the sample import", async () => {
    await seedModule.seedBundledExercises(db);
    seedSpy.mockClear();
    expect(await db.exercises.count()).toBe(739);

    render(<Settings />);
    await expect.poll(() => screen.queryAllByText('Custom exercises').length).toBe(1);
    expect(settingsCount('Custom exercises')).toBe('0');

    await chooseFile(sampleText);
    fireEvent.click(await screen.findByRole('button', { name: dataCopy.import.confirm }));

    await waitFor(() => expect(settingsCount('Custom exercises')).toBe('1'));
    await waitFor(async () => expect(await bundledCount()).toBe(739));
  });
});

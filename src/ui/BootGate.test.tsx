// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type TrainingDb } from '../db/schema';
import { BootGate } from './BootGate';
import { shellCopy } from './copy/shell';
import { render } from './test/render';

const childText = 'child content';
const opened: TrainingDb[] = [];

function freshName(): string {
  return `t-${Math.random().toString(36).slice(2)}`;
}

function freshDb(name: string = freshName()): TrainingDb {
  const database = createDb(name);
  opened.push(database);
  return database;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  // The gate logs only an error name; keep the test output quiet.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

describe('BootGate', () => {
  it('shows the storage error with Retry on an open failure, then recovers without touching data', async () => {
    const database = freshDb();
    await database.meta.put({ key: 'firstLaunchAt', value: 1000 });
    database.close();

    const deleteSpy = vi.spyOn(database, 'delete');
    vi.spyOn(database, 'open').mockImplementationOnce(
      () => Promise.reject(new Error('open failed')) as never,
    );

    render(
      <BootGate database={database}>
        <p>{childText}</p>
      </BootGate>,
    );

    expect(await screen.findByText(shellCopy.storageError)).toBeTruthy();
    expect(screen.queryByText(childText)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: shellCopy.retry }));

    expect(await screen.findByText(childText)).toBeTruthy();
    expect((await database.meta.get('firstLaunchAt'))?.value).toBe(1000);
    expect(deleteSpy).not.toHaveBeenCalled();
  });

  it('shows the blocked line while another connection holds the database, then opens by itself', async () => {
    const name = freshName();
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('legacy');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const database = freshDb(name);

    render(
      <BootGate database={database}>
        <p>{childText}</p>
      </BootGate>,
    );

    expect(await screen.findByText(shellCopy.blocked)).toBeTruthy();
    expect(screen.getByRole('button', { name: shellCopy.retry })).toBeTruthy();
    expect(screen.queryByText(childText)).toBeNull();

    raw.close();

    expect(await screen.findByText(childText)).toBeTruthy();
    expect(screen.queryByText(shellCopy.blocked)).toBeNull();
  });

  it('calls onReady exactly once, only after the database is ready, also after a Retry', async () => {
    const onReady = vi.fn();
    const boot = vi
      .fn<(onBlocked: () => void) => Promise<'ready'>>()
      .mockRejectedValueOnce(new Error('first open fails'))
      .mockResolvedValueOnce('ready');

    render(
      <BootGate boot={boot} onReady={onReady}>
        <p>{childText}</p>
      </BootGate>,
    );

    expect(await screen.findByText(shellCopy.storageError)).toBeTruthy();
    expect(onReady).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: shellCopy.retry }));

    expect(await screen.findByText(childText)).toBeTruthy();
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('shows nothing from the catalog while booting', async () => {
    const pending = deferred<'ready'>();
    const { container } = render(
      <BootGate boot={() => pending.promise}>
        <p>{childText}</p>
      </BootGate>,
    );

    expect(container.textContent).toBe('');

    await act(async () => {
      pending.resolve('ready');
    });
    expect(await screen.findByText(childText)).toBeTruthy();
  });
});

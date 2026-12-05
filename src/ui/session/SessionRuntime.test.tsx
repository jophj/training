// @vitest-environment happy-dom
import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Session } from '../../db/schema';
import { render } from '../test/render';

const acquire = vi.fn(async () => {});
const release = vi.fn(async () => {});
vi.mock('../../platform/keepAwake', () => ({
  keepAwake: {
    acquire: () => acquire(),
    release: () => release(),
    isWebSupported: () => true,
  },
}));

import { SessionRuntime } from './SessionRuntime';

const ACTIVE: Session = {
  id: 'live',
  label: 'Push',
  labelKey: 'push',
  status: 'active',
  startedAt: Date.now() - 10 * 60_000,
  endedAt: null,
  localDate: '2026-12-04',
  timezone: 'UTC',
  sourceTemplateId: null,
  baseSlots: null,
  baseTemplateUpdatedAt: null,
};

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('SessionRuntime keep awake (SESS-11)', () => {
  beforeEach(async () => {
    acquire.mockClear();
    release.mockClear();
    setVisibility('visible');
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await db.sessions.clear();
    await db.settings.clear();
    acquire.mockClear();
    release.mockClear();
  });

  afterEach(async () => {
    cleanup();
    await db.sessions.clear();
    await db.settings.clear();
  });

  it('acquires while a session is active', async () => {
    await db.sessions.put(ACTIVE);
    render(<SessionRuntime />);
    await waitFor(() => expect(acquire).toHaveBeenCalled());
  });

  it('releases when the session is finished', async () => {
    await db.sessions.put(ACTIVE);
    render(<SessionRuntime />);
    await waitFor(() => expect(acquire).toHaveBeenCalled());
    release.mockClear();

    await db.sessions.update('live', { status: 'finished', endedAt: Date.now() });
    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('acquires nothing without an active session', async () => {
    render(<SessionRuntime />);
    // Let the live queries settle before asserting a negative.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(acquire).not.toHaveBeenCalled();
  });
});

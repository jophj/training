// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import { App } from '../App';
import { sessionCopy } from '../copy/session';
import { settingsCopy } from '../copy/settings';
import { Settings } from '../screens/Settings';
import { render } from '../test/render';

const requestBackup = vi.fn();
vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: (...args: unknown[]) => requestBackup(...args),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
}));

let webSupported = true;
vi.mock('../../platform/keepAwake', () => ({
  keepAwake: {
    acquire: async () => {},
    release: async () => {},
    isWebSupported: () => webSupported,
  },
}));

const PRESS: Exercise = {
  id: 'test:press',
  name: 'Test Press',
  nameKey: 'test press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  loadType: 'external',
  source: 'custom',
  sourceId: null,
  datasetVersion: null,
  archivedAt: null,
};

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
  durationSeconds: null,
};

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.settings.clear(),
      ]);
    },
  );
}

describe('Settings Session section', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    webSupported = true;
    window.location.hash = '#/settings';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearTables();
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  it('shows the Session section before About with only the Keep screen on switch, on', async () => {
    render(<Settings />);

    const headings = (await screen.findAllByRole('heading', { level: 2 })).map(
      (heading) => heading.textContent,
    );
    expect(headings[0]).toBe(settingsCopy.session.heading);
    expect(headings.indexOf(settingsCopy.session.heading)).toBeLessThan(
      headings.indexOf(settingsCopy.about.heading),
    );

    const toggle = screen.getByRole('checkbox', {
      name: settingsCopy.session.keepAwake,
    }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    expect(screen.queryByText(/Rest time/)).toBeNull();
    expect(screen.queryByText(/Rest alerts/)).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: /alerts|alarm/i })).toBeNull();
  });

  it('turning the switch off writes keepAwake false and requests the backup once', async () => {
    render(<Settings />);
    fireEvent.click(await screen.findByRole('checkbox', { name: settingsCopy.session.keepAwake }));

    await waitFor(async () => expect((await db.settings.get('keepAwake'))?.value).toBe(false));
    await waitFor(() => expect(requestBackup).toHaveBeenCalledTimes(1));
    expect(requestBackup).toHaveBeenCalledWith('settings-change');
    await waitFor(() =>
      expect(
        (screen.getByRole('checkbox', { name: settingsCopy.session.keepAwake }) as HTMLInputElement)
          .checked,
      ).toBe(false),
    );
  });

  it('shows the unsupported helper under the switch when the browser has no wake lock', async () => {
    webSupported = false;
    render(<Settings />);
    expect(await screen.findByText(settingsCopy.session.keepAwakeUnsupported)).toBeTruthy();
  });

  it('shows no helper when the wake lock is supported', async () => {
    render(<Settings />);
    await screen.findByRole('checkbox', { name: settingsCopy.session.keepAwake });
    expect(screen.queryByText(settingsCopy.session.keepAwakeUnsupported)).toBeNull();
  });
});

describe('Session menu: Keep screen on', () => {
  beforeEach(async () => {
    requestBackup.mockReset();
    requestBackup.mockResolvedValue(undefined);
    webSupported = true;
    window.location.hash = '#/session';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
    await clearTables();
    await db.exercises.put(PRESS);
    await db.sessions.put(ACTIVE);
    await db.sessionExercises.put({
      id: 'se0',
      sessionId: 'live',
      exerciseId: PRESS.id,
      order: 0,
      slotId: null,
      swappedFromExerciseId: null,
    });
  });

  afterEach(async () => {
    cleanup();
    window.location.hash = '#/';
    await clearTables();
  });

  async function openMenu() {
    fireEvent.click(await screen.findByRole('button', { name: sessionCopy.header.menu }));
    return screen.findByRole('menuitemcheckbox', { name: settingsCopy.session.menuKeepAwake });
  }

  it('shows a checked Keep screen on item above Discard session', async () => {
    render(<App />);
    const item = await openMenu();
    expect(item.getAttribute('aria-checked')).toBe('true');

    const discard = await screen.findByRole('menuitem', { name: sessionCopy.header.discard });
    expect(item.compareDocumentPosition(discard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('separator')).toBeTruthy();
  });

  it('toggling it writes keepAwake false and requests the backup', async () => {
    render(<App />);
    fireEvent.click(await openMenu());

    await waitFor(async () => expect((await db.settings.get('keepAwake'))?.value).toBe(false));
    await waitFor(() => expect(requestBackup).toHaveBeenCalledWith('settings-change'));
  });

  it('shows the item unchecked when the setting is already off', async () => {
    await db.settings.put({ key: 'keepAwake', value: false });
    render(<App />);
    const item = await openMenu();
    await waitFor(() => expect(item.getAttribute('aria-checked')).toBe('false'));
  });
});

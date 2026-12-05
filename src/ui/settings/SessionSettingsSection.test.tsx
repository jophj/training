// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRestService } from '../../app/rest/restService';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session } from '../../db/schema';
import type { RestAlertStatus } from '../../platform/restAlerts';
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

const alerts = vi.hoisted(() => ({
  status: vi.fn(),
  requestPermission: vi.fn(),
  openExactAlarmSettings: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  onTap: vi.fn(),
}));

vi.mock('../../platform/restAlerts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../platform/restAlerts')>()),
  restAlerts: alerts,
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

beforeEach(() => {
  for (const fake of Object.values(alerts)) fake.mockReset();
  alerts.status.mockResolvedValue({ display: 'granted', exact: 'granted' });
  alerts.requestPermission.mockResolvedValue('granted');
  alerts.openExactAlarmSettings.mockResolvedValue(undefined);
  alerts.schedule.mockResolvedValue('none');
  alerts.cancel.mockResolvedValue(undefined);
  alerts.onTap.mockResolvedValue(() => {});
});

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

  it('shows the Session section before About with the switch on and Rest time 2:00', async () => {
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
    const select = screen.getByRole('combobox', {
      name: settingsCopy.session.restTime,
    }) as HTMLSelectElement;
    expect(select.value).toBe('120');
    expect(select.selectedOptions[0]?.textContent).toBe('2:00');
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

  it('choosing 1:30 writes restSeconds 90 and requests the backup', async () => {
    render(<Settings />);
    const select = await screen.findByRole('combobox', { name: settingsCopy.session.restTime });
    fireEvent.change(select, { target: { value: '90' } });

    await waitFor(async () => expect((await db.settings.get('restSeconds'))?.value).toBe(90));
    await waitFor(() => expect(requestBackup).toHaveBeenCalledWith('settings-change'));
    // The select re-renders from the live query after the write; wait for the selected option.
    await waitFor(() =>
      expect(
        within(screen.getByRole('combobox', { name: settingsCopy.session.restTime })).getByRole(
          'option',
          { name: '1:30', selected: true },
        ),
      ).toBeTruthy(),
    );
  });

  it('lists exactly 19 rest options from 0:30 to 5:00', async () => {
    render(<Settings />);
    const select = await screen.findByRole('combobox', { name: settingsCopy.session.restTime });
    const labels = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(labels).toHaveLength(19);
    expect(labels[0]).toBe('0:30');
    expect(labels[18]).toBe('5:00');
  });

  it('reads a junk stored restSeconds as the clamped value', async () => {
    await db.settings.put({ key: 'restSeconds', value: 9999 });
    render(<Settings />);
    const select = (await screen.findByRole('combobox', {
      name: settingsCopy.session.restTime,
    })) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('300'));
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

describe('Settings Rest alerts row (LOG-06)', () => {
  const copy = settingsCopy.session;

  async function renderWith(status: RestAlertStatus) {
    alerts.status.mockResolvedValue(status);
    await appRestService.refreshAlertStatus();
    render(<Settings />);
  }

  beforeEach(async () => {
    requestBackup.mockReset();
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

  it('shows On with no action when permission and exact alarms are granted', async () => {
    await renderWith({ display: 'granted', exact: 'granted' });

    expect(await screen.findByText(copy.restAlerts)).toBeTruthy();
    expect(await screen.findByText(copy.restAlertsOn)).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.turnOnAlerts })).toBeNull();
    expect(screen.queryByRole('button', { name: copy.openAlarmSettings })).toBeNull();
    expect(screen.queryByText(copy.restAlertsLateHelper)).toBeNull();
  });

  it('shows May arrive late with the alarm settings button and helper when exact is denied', async () => {
    await renderWith({ display: 'granted', exact: 'denied' });

    expect(await screen.findByText(copy.restAlertsLate)).toBeTruthy();
    expect(screen.getByText(copy.restAlertsLateHelper)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: copy.openAlarmSettings }));

    await waitFor(() => expect(alerts.openExactAlarmSettings).toHaveBeenCalledTimes(1));
    expect(alerts.requestPermission).not.toHaveBeenCalled();
  });

  it.each(['prompt', 'prompt-with-rationale'] as const)(
    'shows Off with Turn on alerts when permission is %s',
    async (display) => {
      await renderWith({ display, exact: 'granted' });

      expect(await screen.findByText(copy.restAlertsOff)).toBeTruthy();
      const button = screen.getByRole('button', { name: copy.turnOnAlerts });
      expect(alerts.requestPermission).not.toHaveBeenCalled();

      alerts.status.mockResolvedValue({ display: 'granted', exact: 'granted' });
      fireEvent.click(button);

      await waitFor(() => expect(alerts.requestPermission).toHaveBeenCalledTimes(1));
      expect(await screen.findByText(copy.restAlertsOn)).toBeTruthy();
      expect(screen.queryByRole('button', { name: copy.turnOnAlerts })).toBeNull();
    },
  );

  it('shows Off with the Android settings helper and no button when permission is denied', async () => {
    await renderWith({ display: 'denied', exact: 'denied' });

    expect(await screen.findByText(copy.restAlertsOff)).toBeTruthy();
    expect(screen.getByText(copy.restAlertsDeniedHelper)).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.turnOnAlerts })).toBeNull();
    expect(screen.queryByRole('button', { name: copy.openAlarmSettings })).toBeNull();
  });

  it('shows Not available when there is no plugin or Notification API', async () => {
    await renderWith({ display: 'unavailable', exact: 'unavailable' });

    expect(await screen.findByText(copy.restAlertsUnavailable)).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.turnOnAlerts })).toBeNull();
    expect(screen.queryByText(copy.restAlertsDeniedHelper)).toBeNull();
  });

  it('reads the status again on mount, so a change made in Android settings shows', async () => {
    await renderWith({ display: 'denied', exact: 'denied' });
    expect(await screen.findByText(copy.restAlertsDeniedHelper)).toBeTruthy();
    cleanup();

    alerts.status.mockResolvedValue({ display: 'granted', exact: 'granted' });
    render(<Settings />);

    expect(await screen.findByText(copy.restAlertsOn)).toBeTruthy();
    expect(screen.queryByText(copy.restAlertsDeniedHelper)).toBeNull();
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

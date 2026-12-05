// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appRestService } from '../../app/rest/restService';
import { bootDatabase } from '../../db/boot';
import { db, type Exercise, type Session, type SetEntry } from '../../db/schema';
import type { RestTimerRow } from '../../domain/session/restTimer';
import type { RestAlertStatus } from '../../platform/restAlerts';
import { App } from '../App';
import { restCopy } from '../copy/rest';
import { render } from '../test/render';
import { RestOffer } from './RestOffer';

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

vi.mock('../../app/backup/scheduler', () => ({
  requestBackup: vi.fn(),
  flushBackupNow: vi.fn(async () => {}),
  reconcileBackup: vi.fn(async () => {}),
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

async function clearTables() {
  await db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.meta, db.settings],
    async () => {
      await Promise.all([
        db.sessions.clear(),
        db.sessionExercises.clear(),
        db.sets.clear(),
        db.exercises.clear(),
        db.meta.delete('restTimer'),
        db.meta.delete('restPermissionOfferDone'),
        db.meta.delete('restExactOfferDone'),
        db.settings.clear(),
      ]);
    },
  );
}

/** An active session "Push" with one logged set and a rest ending `endsInMs` from now. */
async function seedRunningRest(endsInMs = 600_000): Promise<RestTimerRow> {
  const loggedAt = Date.now() - 1000;
  const session: Session = {
    id: 'live',
    label: 'Push',
    labelKey: 'push',
    status: 'active',
    startedAt: loggedAt - 600_000,
    endedAt: null,
    localDate: '2026-12-04',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
  };
  await db.sessions.put(session);
  await db.sessionExercises.put({
    id: 'se0',
    sessionId: 'live',
    exerciseId: PRESS.id,
    order: 0,
    slotId: null,
    swappedFromExerciseId: null,
  });
  const set: SetEntry = {
    id: 'set0',
    sessionId: 'live',
    sessionExerciseId: 'se0',
    exerciseId: PRESS.id,
    index: 0,
    kind: 'normal',
    weightCentikg: 6000,
    reps: 8,
    rirHalves: 2,
    loggedAt,
  };
  await db.sets.put(set);
  const endsAt = Date.now() + endsInMs;
  const row: RestTimerRow = {
    sessionId: 'live',
    setId: 'set0',
    startedAt: endsAt - 120_000,
    endsAt,
  };
  await db.meta.put({ key: 'restTimer', value: row });
  return row;
}

async function flag(key: 'restPermissionOfferDone' | 'restExactOfferDone') {
  return (await db.meta.get(key))?.value;
}

/** Waits until the runtime's first reconcile and status read have reached the port. */
async function booted() {
  await waitFor(() => expect(alerts.schedule).toHaveBeenCalled());
  await waitFor(() => expect(alerts.status).toHaveBeenCalled());
}

const NO_OFFER = [restCopy.offer.permission, restCopy.offer.exact];

beforeEach(async () => {
  for (const fake of Object.values(alerts)) fake.mockReset();
  alerts.status.mockResolvedValue({ display: 'prompt', exact: 'granted' });
  alerts.requestPermission.mockResolvedValue('granted');
  alerts.openExactAlarmSettings.mockResolvedValue(undefined);
  alerts.schedule.mockResolvedValue('native');
  alerts.cancel.mockResolvedValue(undefined);
  alerts.onTap.mockResolvedValue(() => {});
  window.location.hash = '#/session';
  await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  await clearTables();
  await db.exercises.put(PRESS);
  // The service keeps its last status read between tests.
  await appRestService.refreshAlertStatus();
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = '#/';
  await clearTables();
});

describe('RestOffer: notification permission (LOG-06)', () => {
  it('offers alerts in the rest bar and asks for nothing until a tap', async () => {
    await seedRunningRest();
    render(<App />);

    const region = await screen.findByRole('region', { name: restCopy.region });
    expect(await within(region).findByText(restCopy.offer.permission)).toBeTruthy();
    expect(within(region).getByRole('button', { name: restCopy.offer.turnOn })).toBeTruthy();
    expect(within(region).getByRole('button', { name: restCopy.offer.dismiss })).toBeTruthy();
    await booted();
    expect(alerts.requestPermission).not.toHaveBeenCalled();
  });

  it('Turn on alerts hides the offer, sets the flag and schedules the current rest', async () => {
    const row = await seedRunningRest();
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.turnOn }));

    await waitFor(() => expect(screen.queryByText(restCopy.offer.permission)).toBeNull());
    expect(alerts.requestPermission).toHaveBeenCalledTimes(1);
    expect(await flag('restPermissionOfferDone')).toBe(true);
    await waitFor(() =>
      expect(alerts.schedule).toHaveBeenLastCalledWith(
        row.endsAt,
        restCopy.notification.title,
        'Test Press · 2:00 rest',
      ),
    );
  });

  it('stays hidden after a remount once it was answered', async () => {
    await seedRunningRest();
    const view = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.turnOn }));
    await waitFor(() => expect(screen.queryByText(restCopy.offer.permission)).toBeNull());
    view.unmount();

    render(<App />);
    await screen.findByRole('region', { name: restCopy.region });
    await booted();
    for (const text of NO_OFFER) expect(screen.queryByText(text)).toBeNull();
  });
});

function renderOffer(status: RestAlertStatus | null, restKey = 'rest-a') {
  const view = render(<RestOffer sessionId="live" status={status} restKey={restKey} />);
  return {
    ...view,
    again: (next: RestAlertStatus | null, key = restKey) =>
      view.rerender(<RestOffer sessionId="live" status={next} restKey={key} />),
  };
}

const PROMPT: RestAlertStatus = { display: 'prompt', exact: 'granted' };
const LATE: RestAlertStatus = { display: 'granted', exact: 'denied' };

describe('RestOffer: answers and dismissal (LOG-06)', () => {
  it('denied in the system dialog hides the offer for good', async () => {
    alerts.requestPermission.mockResolvedValue('denied');
    const view = renderOffer(PROMPT);
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.turnOn }));

    await waitFor(() => expect(screen.queryByText(restCopy.offer.permission)).toBeNull());
    expect(await flag('restPermissionOfferDone')).toBe(true);
    expect(alerts.schedule).not.toHaveBeenCalled();
    view.unmount();

    renderOffer(PROMPT);
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeTruthy());
    expect(screen.queryByText(restCopy.offer.permission)).toBeNull();
  });

  it('Dismiss hides it for good without asking for permission', async () => {
    const view = renderOffer(PROMPT);
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.dismiss }));

    await waitFor(() => expect(screen.queryByText(restCopy.offer.permission)).toBeNull());
    expect(await flag('restPermissionOfferDone')).toBe(true);
    expect(alerts.requestPermission).not.toHaveBeenCalled();
    view.unmount();

    renderOffer(PROMPT);
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeTruthy());
    expect(screen.queryByText(restCopy.offer.permission)).toBeNull();
    expect(alerts.requestPermission).not.toHaveBeenCalled();
  });

  it('a second tap while the request is open asks only once', async () => {
    let answer: (value: 'granted') => void = () => {};
    alerts.requestPermission.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    renderOffer(PROMPT);
    const button = await screen.findByRole('button', { name: restCopy.offer.turnOn });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(alerts.requestPermission).toHaveBeenCalledTimes(1);
    answer('granted');
    await waitFor(async () => expect(await flag('restPermissionOfferDone')).toBe(true));
  });

  it('shows nothing before the status is known', async () => {
    renderOffer(null);
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeUndefined());
    expect(screen.queryByText(restCopy.offer.permission)).toBeNull();
    expect(screen.queryByText(restCopy.offer.exact)).toBeNull();
  });
});

describe('RestOffer: exact alarms (LOG-06)', () => {
  it('shows the exact-alarm offer once when permission is granted and exact is denied', async () => {
    const view = renderOffer(LATE);
    // vi.waitFor keeps the failure message on one line (Testing Library's appends the DOM).
    await vi.waitFor(() =>
      expect(
        screen.queryByText(restCopy.offer.exact),
        'the exact-alarm offer is shown',
      ).not.toBeNull(),
    );
    const open = screen.getByRole('button', { name: restCopy.offer.openSettingsLabel });
    expect(open.textContent).toBe(restCopy.offer.openSettings);
    expect(screen.queryByText(restCopy.offer.permission)).toBeNull();

    fireEvent.click(open);

    await waitFor(() => expect(screen.queryByText(restCopy.offer.exact)).toBeNull());
    expect(alerts.openExactAlarmSettings).toHaveBeenCalledTimes(1);
    expect(await flag('restExactOfferDone')).toBe(true);
    view.unmount();

    renderOffer(LATE);
    await waitFor(() => expect(db.meta.get('restExactOfferDone')).resolves.toBe(true));
    expect(screen.queryByText(restCopy.offer.exact)).toBeNull();
  });

  it('Dismiss on the exact-alarm offer hides it for good without opening settings', async () => {
    renderOffer(LATE);
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.dismiss }));

    await waitFor(() => expect(screen.queryByText(restCopy.offer.exact)).toBeNull());
    expect(alerts.openExactAlarmSettings).not.toHaveBeenCalled();
    expect(await flag('restExactOfferDone')).toBe(true);
    expect(await flag('restPermissionOfferDone')).toBeUndefined();
  });

  it('with both undecided only the permission offer shows', async () => {
    renderOffer({ display: 'prompt', exact: 'denied' });
    expect(await screen.findByText(restCopy.offer.permission)).toBeTruthy();
    expect(screen.queryByText(restCopy.offer.exact)).toBeNull();
  });

  it('the exact-alarm offer waits for the next rest after permission was just granted', async () => {
    const view = renderOffer(PROMPT, 'rest-a');
    fireEvent.click(await screen.findByRole('button', { name: restCopy.offer.turnOn }));
    await waitFor(async () => expect(await flag('restPermissionOfferDone')).toBe(true));

    view.again(LATE, 'rest-a');
    await waitFor(() => expect(screen.queryByText(restCopy.offer.permission)).toBeNull());
    expect(screen.queryByText(restCopy.offer.exact)).toBeNull();

    view.again(LATE, 'rest-b');
    expect(await screen.findByText(restCopy.offer.exact)).toBeTruthy();
  });

  it('shows no offer when alerts are unavailable', async () => {
    renderOffer({ display: 'unavailable', exact: 'unavailable' });
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeUndefined());
    expect(screen.queryByText(restCopy.offer.permission)).toBeNull();
    expect(screen.queryByText(restCopy.offer.exact)).toBeNull();
  });

  it('shows no offer when alerts are on or notifications were denied', async () => {
    const on = renderOffer({ display: 'granted', exact: 'granted' });
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeUndefined());
    expect(screen.queryByRole('button')).toBeNull();
    on.unmount();

    renderOffer({ display: 'denied', exact: 'denied' });
    await waitFor(() => expect(db.meta.get('restPermissionOfferDone')).resolves.toBeUndefined());
    expect(screen.queryByRole('button')).toBeNull();
  });
});

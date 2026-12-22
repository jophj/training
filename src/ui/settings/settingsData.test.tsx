// @vitest-environment happy-dom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../../db/boot';
import { db } from '../../db/schema';
import { BODYWEIGHT_SETTING_KEY } from '../../db/settingsRepo';
import { App } from '../App';
import { bodyweightCopy } from '../copy/bodyweight';
import { settingsCopy } from '../copy/settings';
import { Settings } from '../screens/Settings';
import { render } from '../test/render';
import { getSettingsData } from './settingsData';

function keepAwakeSwitch() {
  return screen.queryByRole('checkbox', {
    name: settingsCopy.session.keepAwake,
  }) as HTMLInputElement | null;
}

describe('Settings first paint', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db);
    await db.settings.bulkPut([
      { key: 'keepAwake', value: false },
      { key: BODYWEIGHT_SETTING_KEY, value: 8150 },
      { key: 'weeklySessionTarget', value: 5 },
    ]);
  });

  afterEach(async () => {
    cleanup();
    await db.settings.clear();
  });

  it('shows the stored values on the first render while the app is running', async () => {
    render(<App />);
    await waitFor(() => expect(getSettingsData()).toBeDefined());

    // No waiting from here on: this is the first render of the screen.
    render(<Settings />);
    expect(keepAwakeSwitch()?.checked).toBe(false);
    expect((screen.getByLabelText(bodyweightCopy.field) as HTMLInputElement).value).toBe('81.5');
    expect(screen.getByText(settingsCopy.stats.targetValue(5))).toBeTruthy();
    expect(screen.getByText(__APP_VERSION__)).toBeTruthy();
  });

  it('shows no value on a cold open until the stored ones are read', async () => {
    render(<Settings />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(keepAwakeSwitch()).toBeNull();

    await waitFor(() => expect(keepAwakeSwitch()).not.toBeNull());
    expect(keepAwakeSwitch()?.checked).toBe(false);
  });

  it('follows a change made while Settings is closed', async () => {
    render(<App />);
    await waitFor(() => expect(getSettingsData()?.session.keepAwake).toBe(false));
    await db.settings.put({ key: 'keepAwake', value: true });
    await waitFor(() => expect(getSettingsData()?.session.keepAwake).toBe(true));
  });

  it('drops the values when nothing uses them any more', async () => {
    const { unmount } = render(<App />);
    await waitFor(() => expect(getSettingsData()).toBeDefined());
    unmount();
    expect(getSettingsData()).toBeUndefined();
  });
});

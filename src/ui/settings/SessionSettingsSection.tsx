import { Capacitor } from '@capacitor/core';
import { Button, DataList, NativeSelect, Stack, Switch, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { appRestService } from '../../app/rest/restService';
import { db } from '../../db/schema';
import {
  DEFAULT_SESSION_SETTINGS,
  loadSessionSettings,
  REST_SECONDS_OPTIONS,
  type SessionSettingKey,
  saveSetting,
} from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';
import { type RestAlertStatus, restAlerts } from '../../platform/restAlerts';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';
import { useRestAlertStatus } from '../hooks/useRestAlertStatus';

async function change(key: SessionSettingKey, value: boolean | number) {
  const outcome = await saveSetting(db, key, value);
  if (outcome === 'saved') void requestBackup('settings-change');
}

type AlertAction = 'turnOn' | 'openAlarm';

interface RestAlertsView {
  value: string;
  action: AlertAction | null;
  helper: string | null;
}

/**
 * What the Rest alerts row says for a status. 'prompt-with-rationale' still offers the button:
 * Android shows its dialog again after one refusal. A permanent refusal (denied) cannot be fixed
 * from here, so only the helper naming Android settings shows.
 */
function restAlertsView(status: RestAlertStatus | null): RestAlertsView {
  const copy = settingsCopy.session;
  if (status === null) return { value: '', action: null, helper: null };
  switch (status.display) {
    case 'granted':
      return status.exact === 'denied'
        ? { value: copy.restAlertsLate, action: 'openAlarm', helper: copy.restAlertsLateHelper }
        : { value: copy.restAlertsOn, action: null, helper: null };
    case 'prompt':
    case 'prompt-with-rationale':
      return { value: copy.restAlertsOff, action: 'turnOn', helper: null };
    case 'denied':
      return { value: copy.restAlertsOff, action: null, helper: copy.restAlertsDeniedHelper };
    case 'unavailable':
      return { value: copy.restAlertsUnavailable, action: null, helper: null };
  }
}

/**
 * The Settings "Session" card: keep the screen on during a session (default on) and the rest
 * time (0:30 to 5:00 in 15 s steps, default 2:00). Values come from a live read, so the session
 * menu's own Keep screen on item and this switch always agree. On the web without the Screen Wake
 * Lock API a helper line says so; the native app always supports it.
 */
export function SessionSettingsSection() {
  const settings = useLiveQuery(() => loadSessionSettings(db), []) ?? DEFAULT_SESSION_SETTINGS;
  const unsupported = !Capacitor.isNativePlatform() && !keepAwake.isWebSupported();
  const alertStatus = useRestAlertStatus();
  const alertsView = restAlertsView(alertStatus);
  const { action } = alertsView;
  const alertBusy = useRef(false);

  // Both buttons are explicit taps; single-flight so a double tap opens one dialog or one screen.
  async function alertAction(action: AlertAction) {
    if (alertBusy.current) return;
    alertBusy.current = true;
    try {
      if (action === 'turnOn') await restAlerts.requestPermission();
      else await restAlerts.openExactAlarmSettings();
      await appRestService.refreshAlertStatus();
    } finally {
      alertBusy.current = false;
    }
  }

  return (
    <SectionCard heading={settingsCopy.session.heading}>
      <Stack gap="3" align="stretch">
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.session.keepAwake}>
            <Switch.Root
              size="lg"
              colorPalette="accent"
              checked={settings.keepAwake}
              onCheckedChange={(details) => void change('keepAwake', details.checked)}
            >
              <Switch.HiddenInput aria-label={settingsCopy.session.keepAwake} />
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch.Root>
          </SettingsRow>
        </DataList.Root>
        {unsupported ? (
          <Text fontSize="13px" color="fg.muted">
            {settingsCopy.session.keepAwakeUnsupported}
          </Text>
        ) : null}
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.session.restTime}>
            <NativeSelect.Root w="auto" minW="28">
              <NativeSelect.Field
                aria-label={settingsCopy.session.restTime}
                minH="12"
                value={String(settings.restSeconds)}
                onChange={(event) => void change('restSeconds', Number(event.currentTarget.value))}
              >
                {REST_SECONDS_OPTIONS.map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {settingsCopy.session.restOption(seconds)}
                  </option>
                ))}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </SettingsRow>
        </DataList.Root>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.session.restAlerts}>{alertsView.value}</SettingsRow>
        </DataList.Root>
        {action === null ? null : (
          <Button
            type="button"
            colorPalette="gray"
            variant="subtle"
            size="xl"
            alignSelf="flex-end"
            onClick={() => void alertAction(action)}
          >
            {action === 'turnOn'
              ? settingsCopy.session.turnOnAlerts
              : settingsCopy.session.openAlarmSettings}
          </Button>
        )}
        {alertsView.helper === null ? null : (
          <Text fontSize="13px" color="fg.muted">
            {alertsView.helper}
          </Text>
        )}
      </Stack>
    </SectionCard>
  );
}

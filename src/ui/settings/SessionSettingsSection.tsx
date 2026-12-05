import { Capacitor } from '@capacitor/core';
import { DataList, NativeSelect, Stack, Switch, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { requestBackup } from '../../app/backup/scheduler';
import { db } from '../../db/schema';
import {
  DEFAULT_SESSION_SETTINGS,
  loadSessionSettings,
  REST_SECONDS_OPTIONS,
  type SessionSettingKey,
  saveSetting,
} from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';

async function change(key: SessionSettingKey, value: boolean | number) {
  const outcome = await saveSetting(db, key, value);
  if (outcome === 'saved') void requestBackup('settings-change');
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
      </Stack>
    </SectionCard>
  );
}

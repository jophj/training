import { Capacitor } from '@capacitor/core';
import { DataList, Stack, Switch, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { requestBackup } from '../../app/backup/scheduler';
import { db } from '../../db/schema';
import {
  DEFAULT_SESSION_SETTINGS,
  loadSessionSettings,
  type SessionSettingKey,
  saveSetting,
} from '../../db/settingsRepo';
import { keepAwake } from '../../platform/keepAwake';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';

async function change(key: SessionSettingKey, value: boolean) {
  const outcome = await saveSetting(db, key, value);
  if (outcome === 'saved') void requestBackup('settings-change');
}

/**
 * The Settings "Session" card: one switch, keep the screen on during a session (default on). The
 * value comes from a live read, so the session menu's own Keep screen on item and this switch
 * always agree. On the web without the Screen Wake Lock API a helper line says so; the native app
 * always supports it.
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
      </Stack>
    </SectionCard>
  );
}

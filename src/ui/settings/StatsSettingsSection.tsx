import { Button, DataList, VisuallyHidden } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { DEFAULT_STATS_SETTINGS } from '../../db/settingsRepo';
import { formatRir } from '../../domain/units';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';
import { TargetSheet, ThresholdSheet } from '../stats/StatsSettingSheets';
import { useStatsSettings } from '../stats/useStatsSettings';

type OpenSheet = 'target' | 'threshold' | null;

/**
 * The Settings "Stats" card: the weekly session target and the hard-set RIR threshold, each a value
 * button that opens its stepper sheet. Values come from a live read, so a saved change shows at
 * once. A save is announced politely and focus returns to the button that opened the sheet.
 */
export function StatsSettingsSection() {
  const settings = useStatsSettings();
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const [announcement, setAnnouncement] = useState('');
  const targetButton = useRef<HTMLButtonElement>(null);
  const thresholdButton = useRef<HTMLButtonElement>(null);

  function close() {
    const opener = openSheet === 'target' ? targetButton : thresholdButton;
    setOpenSheet(null);
    // The sheet unmounts as it closes; focus the opener once that has happened.
    setTimeout(() => opener.current?.focus(), 0);
  }

  const copy = settingsCopy.stats;
  const current = settings ?? DEFAULT_STATS_SETTINGS;
  const thresholdText = formatRir(current.hardSetMaxRirHalves);

  return (
    <SectionCard heading={copy.heading}>
      <DataList.Root orientation="horizontal">
        <SettingsRow label={copy.targetRow}>
          {settings === undefined ? null : (
            <Button
              ref={targetButton}
              type="button"
              colorPalette="gray"
              variant="subtle"
              minH="12"
              px="4"
              fontSize="16px"
              fontWeight="semibold"
              aria-label={copy.targetName(settings.weeklySessionTarget)}
              onClick={() => setOpenSheet('target')}
            >
              {copy.targetValue(settings.weeklySessionTarget)}
            </Button>
          )}
        </SettingsRow>
        <SettingsRow label={copy.thresholdRow}>
          {settings === undefined ? null : (
            <Button
              ref={thresholdButton}
              type="button"
              colorPalette="gray"
              variant="subtle"
              minH="12"
              px="4"
              fontSize="16px"
              fontWeight="semibold"
              aria-label={copy.thresholdName(thresholdText)}
              onClick={() => setOpenSheet('threshold')}
            >
              {copy.thresholdValue(thresholdText)}
            </Button>
          )}
        </SettingsRow>
      </DataList.Root>

      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>

      <TargetSheet
        open={openSheet === 'target'}
        value={current.weeklySessionTarget}
        onClose={close}
        onSaved={setAnnouncement}
      />
      <ThresholdSheet
        open={openSheet === 'threshold'}
        value={current.hardSetMaxRirHalves}
        onClose={close}
        onSaved={setAnnouncement}
      />
    </SectionCard>
  );
}

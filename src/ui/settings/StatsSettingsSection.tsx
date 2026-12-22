import { Button, DataList, VisuallyHidden } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import type { StatsSettings } from '../../db/settingsRepo';
import { formatRir } from '../../domain/units';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';
import { TargetSheet, ThresholdSheet } from '../stats/StatsSettingSheets';

type OpenSheet = 'target' | 'threshold' | null;

/**
 * The Settings "Stats" card: the weekly session target and the hard-set RIR threshold, each a value
 * button that opens its stepper sheet. Values come from the live Settings store, so a saved change
 * shows at once. A save is announced politely and focus returns to the button that opened the
 * sheet.
 */
export function StatsSettingsSection({ settings }: { settings: StatsSettings }) {
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const [announcement, setAnnouncement] = useState('');
  const targetButton = useRef<HTMLButtonElement>(null);
  const thresholdButton = useRef<HTMLButtonElement>(null);

  const close = () => setOpenSheet(null);

  const copy = settingsCopy.stats;
  const thresholdText = formatRir(settings.hardSetMaxRirHalves);

  return (
    <SectionCard heading={copy.heading}>
      <DataList.Root orientation="horizontal">
        <SettingsRow label={copy.targetRow}>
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
        </SettingsRow>
        <SettingsRow label={copy.thresholdRow}>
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
        </SettingsRow>
      </DataList.Root>

      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>

      <TargetSheet
        open={openSheet === 'target'}
        value={settings.weeklySessionTarget}
        onClose={close}
        onSaved={setAnnouncement}
        returnFocusTo={() => targetButton.current}
      />
      <ThresholdSheet
        open={openSheet === 'threshold'}
        value={settings.hardSetMaxRirHalves}
        onClose={close}
        onSaved={setAnnouncement}
        returnFocusTo={() => thresholdButton.current}
      />
    </SectionCard>
  );
}

import {
  Box,
  Button,
  Drawer,
  Flex,
  Heading,
  HStack,
  IconButton,
  Portal,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import {
  type StatsSettingOutcome,
  setHardSetThreshold,
  setWeeklySessionTarget,
} from '../../app/commands/statsSettings';
import { db, type TrainingDb } from '../../db/schema';
import {
  HARD_SET_MAX_RIR_HALVES_MAX,
  HARD_SET_MAX_RIR_HALVES_MIN,
  WEEKLY_SESSION_TARGET_MAX,
  WEEKLY_SESSION_TARGET_MIN,
} from '../../db/settingsRepo';
import { formatRir } from '../../domain/units';
import { MinusIcon, PlusIcon } from '../components/icons';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { settingsCopy } from '../copy/settings';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';

export interface StatsSettingSheetProps {
  open: boolean;
  /** The current stored number: sessions per week, or half-RIR for the threshold. */
  value: number;
  /** Back, the backdrop, Close without saving, an unchanged Save and a completed save. */
  onClose: () => void;
  /** Called after a write with the text for the polite save announcement. */
  onSaved: (announcement: string) => void;
  /** Where focus goes when the sheet closes: the button that opened it. */
  returnFocusTo?: () => HTMLElement | null;
}

interface StepperConfig {
  title: string;
  caption: string;
  lower: string;
  raise: string;
  helper: string;
  close: string;
  save: string;
  failed: string;
  min: number;
  max: number;
  /** The number as shown in the value block. */
  text: (value: number) => string;
  valueAnnouncement: (value: number) => string;
  saved: (value: number) => string;
  write: (database: TrainingDb, value: number) => Promise<StatsSettingOutcome>;
}

const targetConfig: StepperConfig = {
  ...settingsCopy.stats.targetSheet,
  min: WEEKLY_SESSION_TARGET_MIN,
  max: WEEKLY_SESSION_TARGET_MAX,
  text: (value) => String(value),
  write: setWeeklySessionTarget,
};

const thresholdConfig: StepperConfig = {
  ...settingsCopy.stats.thresholdSheet,
  min: HARD_SET_MAX_RIR_HALVES_MIN,
  max: HARD_SET_MAX_RIR_HALVES_MAX,
  text: formatRir,
  valueAnnouncement: (value) =>
    settingsCopy.stats.thresholdSheet.valueAnnouncement(formatRir(value)),
  saved: (value) => settingsCopy.stats.thresholdSheet.saved(formatRir(value)),
  write: setHardSetThreshold,
};

/** The weekly session target sheet: 1 to 14 sessions, steps of 1. */
export function TargetSheet(props: StatsSettingSheetProps) {
  return <StepperSheet {...props} config={targetConfig} />;
}

/** The hard-set RIR threshold sheet: RIR 0 to 5 in steps of 0.5 (stored as half-RIR 0 to 10). */
export function ThresholdSheet(props: StatsSettingSheetProps) {
  return <StepperSheet {...props} config={thresholdConfig} />;
}

function StepperSheet({
  open,
  value,
  onClose,
  onSaved,
  returnFocusTo,
  config,
}: StatsSettingSheetProps & { config: StepperConfig }) {
  useBackClose(open, onClose);
  // Each open gets its own form and so its own draft: an open that lands during the previous exit
  // animation would otherwise reuse the old body and its stale draft.
  const [wasOpen, setWasOpen] = useState(open);
  const [openCount, setOpenCount] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount((count) => count + 1);
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      finalFocusEl={returnFocusTo}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <StepperForm
              key={openCount}
              value={value}
              config={config}
              onClose={onClose}
              onSaved={onSaved}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function StepperForm({
  value,
  config,
  onClose,
  onSaved,
}: Pick<StatsSettingSheetProps, 'value' | 'onClose' | 'onSaved'> & { config: StepperConfig }) {
  // The form mounts each time the sheet opens, so the draft starts at the stored value.
  const [draft, setDraft] = useState(value);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);

  function step(delta: number) {
    setDraft((current) => Math.min(config.max, Math.max(config.min, current + delta)));
    setFailed(false);
  }

  async function submit() {
    if (saving.current) return;
    if (draft === value) {
      onClose();
      return;
    }
    saving.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const outcome = await config.write(db, draft);
      if (outcome === 'failed') {
        setFailed(true);
        return;
      }
      if (outcome === 'saved') void requestBackup('settings-change');
      onSaved(config.saved(draft));
      onClose();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <SheetBody>
        <Drawer.Title asChild>
          <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
            {config.title}
          </Heading>
        </Drawer.Title>

        <HStack justify="center" gap="4">
          <IconButton
            type="button"
            colorPalette="gray"
            variant="subtle"
            boxSize="12"
            borderRadius="full"
            aria-label={config.lower}
            disabled={draft <= config.min}
            onClick={() => step(-1)}
          >
            <MinusIcon />
          </IconButton>
          <Box minW="24" textAlign="center">
            <Text fontFamily="heading" fontSize="34px" fontWeight="semibold" lineHeight="1.1">
              {config.text(draft)}
            </Text>
            <Text fontSize="16px" color="fg.muted">
              {config.caption}
            </Text>
            <VisuallyHidden aria-live="polite">{config.valueAnnouncement(draft)}</VisuallyHidden>
          </Box>
          <IconButton
            type="button"
            colorPalette="gray"
            variant="subtle"
            boxSize="12"
            borderRadius="full"
            aria-label={config.raise}
            disabled={draft >= config.max}
            onClick={() => step(1)}
          >
            <PlusIcon />
          </IconButton>
        </HStack>

        <Text fontSize="13px" color="fg.muted">
          {config.helper}
        </Text>
      </SheetBody>
      <SheetFooter>
        {failed ? (
          <Text mb="4" role="alert" fontSize="13px" color="danger.fg">
            {config.failed}
          </Text>
        ) : null}
        <Flex {...actionRow}>
          <Drawer.CloseTrigger asChild position="static">
            <Button type="button" variant="outline" {...sheetCloseAction}>
              {config.close}
            </Button>
          </Drawer.CloseTrigger>
          <Button
            type="button"
            colorPalette="accent"
            {...sheetPrimaryAction}
            disabled={busy}
            onClick={() => void submit()}
          >
            {config.save}
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

import {
  Button,
  chakra,
  Drawer,
  Field,
  Flex,
  Heading,
  Input,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type RefObject, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { renameSessionLabel } from '../../app/commands/historyEdit';
import { db, type Session } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { cleanLabel, LABEL_MAX, normalizeKey } from '../../domain/keys';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';

const NO_LABELS: string[] = [];

export interface RenameLabelSheetProps {
  open: boolean;
  session: Session;
  onClose: () => void;
  /** After the label was written, before the sheet closes. */
  onRenamed: (label: string) => void;
}

/**
 * Renames a past session's label. An unchanged value closes without writing; the label adopts the
 * casing of an earlier session with the same key (the command decides). Closing writes nothing.
 */
export function RenameLabelSheet({ open, session, onClose, onRenamed }: RenameLabelSheetProps) {
  useBackClose(open, onClose);
  // Each open gets its own body, so the field starts from the session's current label every time.
  const [wasOpen, setWasOpen] = useState(open);
  const [openCount, setOpenCount] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount((count) => count + 1);
  }
  const input = useRef<HTMLInputElement>(null);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      initialFocusEl={() => input.current}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <RenameBody
              key={openCount}
              session={session}
              input={input}
              onClose={onClose}
              onRenamed={onRenamed}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps extends Omit<RenameLabelSheetProps, 'open'> {
  input: RefObject<HTMLInputElement | null>;
}

function RenameBody({ session, input, onClose, onRenamed }: BodyProps) {
  const [label, setLabel] = useState(session.label);
  const [labelError, setLabelError] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const writing = useRef(false);
  const recent = useLiveQuery(() => recentLabels(db), [], NO_LABELS);
  const currentKey = normalizeKey(label);

  async function onSave() {
    if (writing.current) return;
    const cleaned = cleanLabel(label);
    if (cleaned === '') {
      setLabelError(true);
      setFailed(false);
      input.current?.focus();
      return;
    }
    if (cleaned === session.label) {
      onClose();
      return;
    }
    writing.current = true;
    setBusy(true);
    setLabelError(false);
    setFailed(false);
    try {
      const outcome = await renameSessionLabel(db, session.id, cleaned);
      if (outcome.kind === 'renamed') {
        void requestBackup('history-edit');
        onRenamed(outcome.label);
        onClose();
      } else if (
        outcome.kind === 'unchanged' ||
        outcome.kind === 'not_found' ||
        outcome.kind === 'session_active'
      ) {
        // Nothing to write, or the session changed under the sheet: the live screen shows it.
        onClose();
      } else if (outcome.kind === 'invalid_label') {
        setLabelError(true);
        input.current?.focus();
      } else {
        setFailed(true);
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <SheetBody>
        <Drawer.Title asChild>
          <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
            {historyCopy.rename.title}
          </Heading>
        </Drawer.Title>
        <Field.Root invalid={labelError}>
          <Field.Label fontSize="13px" color="fg.muted">
            {workoutsCopy.editor.labelLabel}
          </Field.Label>
          <Input
            ref={input}
            value={label}
            maxLength={LABEL_MAX}
            onChange={(event) => setLabel(event.currentTarget.value)}
            onBlur={() => setLabel((current) => current.trim().replace(/\s+/g, ' '))}
            h="14"
            px="4"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg.muted"
            autoComplete="off"
          />
          <Field.HelperText fontSize="13px" color="fg.muted">
            {workoutsCopy.editor.labelHelper}
          </Field.HelperText>
          <Field.ErrorText>{sessionCopy.start.labelRequired}</Field.ErrorText>
        </Field.Root>
        {recent.length === 0 ? null : (
          <Stack gap="2">
            <Text fontSize="13px" color="fg.muted">
              {workoutsCopy.editor.recentLabels}
            </Text>
            <Flex gap="2" overflowX="auto" touchAction="pan-x" pb="1">
              {recent.map((recentLabel) => {
                const selected = normalizeKey(recentLabel) === currentKey;
                return (
                  <chakra.button
                    key={recentLabel}
                    type="button"
                    onClick={() => {
                      setLabel(recentLabel);
                      setLabelError(false);
                    }}
                    aria-pressed={selected}
                    flexShrink="0"
                    h="12"
                    px="4"
                    borderRadius="full"
                    borderWidth="1px"
                    borderColor={selected ? 'border.emphasized' : 'border'}
                    bg={selected ? 'bg.muted' : 'bg.panel'}
                    fontSize="16px"
                    fontWeight={selected ? 'semibold' : 'normal'}
                    cursor="pointer"
                    touchAction="manipulation"
                    whiteSpace="nowrap"
                  >
                    {recentLabel}
                  </chakra.button>
                );
              })}
            </Flex>
          </Stack>
        )}
      </SheetBody>
      <SheetFooter>
        {failed ? (
          <Text mb="4" fontSize="13px" color="danger.fg" role="alert">
            {historyCopy.rename.failed}
          </Text>
        ) : null}
        <Flex {...actionRow}>
          <Drawer.CloseTrigger asChild position="static">
            <Button variant="outline" {...sheetCloseAction}>
              {historyCopy.editSet.close}
            </Button>
          </Drawer.CloseTrigger>
          <Button
            colorPalette="accent"
            {...sheetPrimaryAction}
            disabled={busy}
            aria-busy={busy}
            onClick={() => void onSave()}
          >
            {historyCopy.rename.save}
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

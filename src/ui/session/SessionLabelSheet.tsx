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
import { setSessionLabel } from '../../app/commands/sessionLabel';
import { db, type Session } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { LABEL_MAX, normalizeKey } from '../../domain/keys';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';

const NO_LABELS: string[] = [];

export interface SessionLabelSheetProps {
  open: boolean;
  session: Session;
  onClose: () => void;
}

/**
 * Sets, changes or clears the label of the live session. An empty field clears it. The label
 * adopts the casing of an earlier session with the same key (the command decides). Closing writes
 * nothing. The label is captured in the rolling backup when the session is finished.
 */
export function SessionLabelSheet({ open, session, onClose }: SessionLabelSheetProps) {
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
            <LabelBody key={openCount} session={session} input={input} onClose={onClose} />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps extends Omit<SessionLabelSheetProps, 'open'> {
  input: RefObject<HTMLInputElement | null>;
}

function LabelBody({ session, input, onClose }: BodyProps) {
  const [label, setLabel] = useState(session.label);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const writing = useRef(false);
  const recent = useLiveQuery(() => recentLabels(db), [], NO_LABELS);
  const currentKey = normalizeKey(label);

  async function onSave() {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const outcome = await setSessionLabel(db, session.id, label);
      if (outcome.kind === 'failed') {
        setFailed(true);
      } else {
        // labelled, unchanged, not_found and not_active: nothing more to write here.
        onClose();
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
            {session.label === '' ? sessionCopy.header.addLabel : sessionCopy.header.changeLabel}
          </Heading>
        </Drawer.Title>
        <Field.Root>
          <Field.Label fontSize="13px" color="fg.muted">
            {sessionCopy.start.labelField}
          </Field.Label>
          <Input
            ref={input}
            value={label}
            maxLength={LABEL_MAX}
            placeholder={sessionCopy.start.labelPlaceholder}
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
            {sessionCopy.label.helper}
          </Field.HelperText>
        </Field.Root>
        {recent.length === 0 ? null : (
          <Stack gap="2">
            <Text fontSize="13px" color="fg.muted">
              {sessionCopy.start.recentLabels}
            </Text>
            <Flex gap="2" overflowX="auto" touchAction="pan-x" pb="1">
              {recent.map((recentLabel) => {
                const selected = normalizeKey(recentLabel) === currentKey;
                return (
                  <chakra.button
                    key={recentLabel}
                    type="button"
                    onClick={() => setLabel(recentLabel)}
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
            {sessionCopy.label.failed}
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
            {sessionCopy.label.save}
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

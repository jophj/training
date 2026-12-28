import { Button, Drawer, Field, Flex, Heading, Input, Portal, Text } from '@chakra-ui/react';
import { type RefObject, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import { saveSessionAsTemplate } from '../../app/commands/templates';
import { db, type Session } from '../../db/schema';
import { LABEL_MAX } from '../../domain/keys';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { historyCopy } from '../copy/history';
import { workoutsCopy } from '../copy/workouts';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';

export interface SaveAsWorkoutSheetProps {
  open: boolean;
  session: Session;
  /** Exercises in the session, zero-set ones included: the helper line counts them. */
  exerciseCount: number;
  onClose: () => void;
}

/**
 * Saves a finished session as a new saved workout: its exercises in session order and its label.
 * Success opens the new workout in the editor (a push, so Back returns to the session).
 */
export function SaveAsWorkoutSheet({
  open,
  session,
  exerciseCount,
  onClose,
}: SaveAsWorkoutSheetProps) {
  useBackClose(open, onClose);
  // Each open gets its own body, so the name starts from the session label every time.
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
            <SaveAsBody
              key={openCount}
              session={session}
              exerciseCount={exerciseCount}
              input={input}
              onClose={onClose}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps extends Omit<SaveAsWorkoutSheetProps, 'open'> {
  input: RefObject<HTMLInputElement | null>;
}

function SaveAsBody({ session, exerciseCount, input, onClose }: BodyProps) {
  const [, navigate] = useLocation();
  const [name, setName] = useState(session.label);
  const [nameError, setNameError] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const saving = useRef(false);

  async function onSave() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setNameError(false);
    setFailed(false);
    try {
      const outcome = await saveSessionAsTemplate(db, session.id, name);
      if (outcome.kind === 'created') {
        void requestBackup('workout-change');
        onClose();
        navigate(`/workouts/${outcome.templateId}`);
      } else if (outcome.kind === 'invalid_name') {
        setNameError(true);
        input.current?.focus();
      } else {
        // Not found, active, no exercises or a failed write: nothing was created.
        setFailed(true);
      }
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
            {historyCopy.saveAs.title}
          </Heading>
        </Drawer.Title>
        <Field.Root invalid={nameError}>
          <Field.Label fontSize="13px" color="fg.muted">
            {workoutsCopy.editor.nameLabel}
          </Field.Label>
          <Input
            ref={input}
            value={name}
            maxLength={LABEL_MAX}
            onChange={(event) => setName(event.currentTarget.value)}
            onBlur={() => setName((current) => current.trim().replace(/\s+/g, ' '))}
            h="14"
            px="4"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg.muted"
            autoComplete="off"
          />
          <Field.HelperText fontSize="13px" color="fg.muted">
            {session.label === ''
              ? historyCopy.saveAs.helperUnlabeled(exerciseCount)
              : historyCopy.saveAs.helper(exerciseCount, session.label)}
          </Field.HelperText>
          <Field.ErrorText>{workoutsCopy.editor.nameRequired}</Field.ErrorText>
        </Field.Root>
      </SheetBody>
      <SheetFooter>
        {failed ? (
          <Text mb="4" fontSize="13px" color="danger.fg" role="alert">
            {workoutsCopy.editor.saveFailed}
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
            {workoutsCopy.editor.save}
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

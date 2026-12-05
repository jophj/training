import { Button, Drawer, Field, Flex, Heading, Input, Portal, Text } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { parseBodyweightInput, saveBodyweight } from '../../app/commands/bodyweight';
import { db } from '../../db/schema';
import { formatKg } from '../../domain/units';
import { bodyweightCopy } from '../copy/bodyweight';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom } from '../theme/insets';

type FormError = 'invalid' | 'failed' | null;

export interface BodyweightSheetProps {
  open: boolean;
  /** Back, the backdrop, Close without saving and a completed save: nothing is written on the first three. */
  onClose: () => void;
  /** The newest stored bodyweight in centikg, or null; prefills the field. */
  latestCentikg: number | null;
}

/**
 * The Bodyweight bottom sheet shared by Settings and the exercise card. One decimal number in kg
 * ('.' or ',' as separator) is validated on Save only; a good value is written for today (a
 * same-day entry is replaced), the backup is requested and the sheet closes. A write failure keeps
 * the sheet open with the input.
 */
export function BodyweightSheet({ open, onClose, latestCentikg }: BodyweightSheetProps) {
  useBackClose(open, onClose);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      initialFocusEl={() => inputRef.current}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <BodyweightForm latestCentikg={latestCentikg} inputRef={inputRef} onClose={onClose} />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function BodyweightForm({
  latestCentikg,
  inputRef,
  onClose,
}: Pick<BodyweightSheetProps, 'latestCentikg' | 'onClose'> & {
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [text, setText] = useState(() => (latestCentikg === null ? '' : formatKg(latestCentikg)));
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);

  async function submit() {
    if (saving.current) return;
    const weight = parseBodyweightInput(text);
    if (weight === null) {
      setError('invalid');
      return;
    }
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await saveBodyweight(db, weight);
      if (outcome.kind === 'saved') {
        void requestBackup('settings-change');
        onClose();
        return;
      }
      setError(outcome.kind === 'invalid' ? 'invalid' : 'failed');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <Drawer.Body
      display="flex"
      flexDirection="column"
      gap="4"
      px="4"
      pt="5"
      pb={`max(${insetBottom}, 24px)`}
    >
      <Drawer.Title asChild>
        <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
          {bodyweightCopy.sheet.title}
        </Heading>
      </Drawer.Title>

      <Field.Root invalid={error === 'invalid'}>
        <Field.Label fontSize="13px" color="fg.muted">
          {bodyweightCopy.sheet.field}
        </Field.Label>
        <Input
          ref={inputRef}
          value={text}
          inputMode="decimal"
          onChange={(event) => {
            setText(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void submit();
          }}
          h="14"
          px="4"
          fontSize="16px"
          borderRadius="2xl"
          bg="bg"
          autoComplete="off"
        />
        <Field.ErrorText fontSize="13px" color="danger.fg">
          {bodyweightCopy.sheet.invalid}
        </Field.ErrorText>
      </Field.Root>

      <Text fontSize="13px" color="fg.muted">
        {bodyweightCopy.sheet.helper}
      </Text>

      {error === 'failed' ? (
        <Text role="alert" fontSize="13px" color="danger.fg">
          {bodyweightCopy.sheet.failed}
        </Text>
      ) : null}

      <Flex gap="2">
        <Drawer.CloseTrigger asChild position="static">
          <Button type="button" variant="outline" h="14" px="6">
            {bodyweightCopy.sheet.close}
          </Button>
        </Drawer.CloseTrigger>
        <Button
          type="button"
          colorPalette="accent"
          h="14"
          flex="1"
          minW="0"
          disabled={busy}
          onClick={() => void submit()}
        >
          {bodyweightCopy.sheet.save}
        </Button>
      </Flex>
    </Drawer.Body>
  );
}

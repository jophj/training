import { Button, Field, Flex, Input, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { parseBodyweightInput, saveBodyweight } from '../../app/commands/bodyweight';
import { db } from '../../db/schema';
import { loadBodyweightCentikg } from '../../db/settingsRepo';
import { formatKg } from '../../domain/units';
import { SectionCard } from '../components/SectionCard';
import { bodyweightCopy } from '../copy/bodyweight';

type FormError = 'invalid' | 'failed' | null;

/**
 * The Settings "Bodyweight" card: one value in kg ('.' or ',' as the decimal separator). It is
 * validated on Save only; a good value overwrites the stored one, the backup is requested and the
 * field shows the stored value. The value is the bodyweight of every session in the bodyweight-load
 * figures. A write failure keeps the typed text.
 */
export function BodyweightSection() {
  const stored = useLiveQuery(() => loadBodyweightCentikg(db), []);
  // null means untouched: the field then shows the stored value.
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);

  const shown = text ?? (stored === undefined || stored === null ? '' : formatKg(stored));

  async function submit() {
    if (saving.current) return;
    const weight = parseBodyweightInput(shown);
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
        setText(null);
        return;
      }
      setError(outcome.kind === 'invalid' ? 'invalid' : 'failed');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <SectionCard heading={bodyweightCopy.section}>
      <Field.Root invalid={error === 'invalid'}>
        <Field.Label fontSize="13px" color="fg.muted">
          {bodyweightCopy.field}
        </Field.Label>
        <Flex gap="2" w="full">
          <Input
            value={shown}
            placeholder={bodyweightCopy.notSet}
            inputMode="decimal"
            autoComplete="off"
            onChange={(event) => {
              setText(event.currentTarget.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void submit();
            }}
            h="12"
            flex="1"
            minW="0"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg"
          />
          <Button
            type="button"
            colorPalette="accent"
            minH="12"
            px="5"
            aria-label={bodyweightCopy.saveLabel}
            disabled={busy}
            onClick={() => void submit()}
          >
            {bodyweightCopy.save}
          </Button>
        </Flex>
        <Field.ErrorText fontSize="13px" color="danger.fg">
          {bodyweightCopy.invalid}
        </Field.ErrorText>
      </Field.Root>

      <Text fontSize="13px" color="fg.muted">
        {bodyweightCopy.helper}
      </Text>

      {error === 'failed' ? (
        <Text role="alert" fontSize="13px" color="danger.fg">
          {bodyweightCopy.failed}
        </Text>
      ) : null}
    </SectionCard>
  );
}

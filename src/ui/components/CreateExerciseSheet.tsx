import {
  Button,
  Drawer,
  Field,
  Flex,
  Heading,
  Input,
  NativeSelect,
  Portal,
  SegmentGroup,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { createExercise } from '../../app/commands/createExercise';
import { db } from '../../db/schema';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../../domain/exercises/types';
import { EXERCISE_NAME_MAX } from '../../domain/keys';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom } from '../theme/insets';

const LOAD_TYPES = ['external', 'bodyweight'] as const;
type LoadType = (typeof LOAD_TYPES)[number];
type FormError = 'nameRequired' | 'duplicate' | 'failed' | null;

export interface CreateExerciseSheetProps {
  open: boolean;
  /** The text typed in the search; prefills the name (cut to 60 characters). */
  initialName: string;
  /** Back, the backdrop and Android Back: closes only this sheet. */
  onClose: () => void;
  /** The new exercise's id; the caller selects it. */
  onCreated: (exerciseId: string) => void;
}

/**
 * The New exercise sheet nested in the search: name, equipment, primary muscle and load type.
 * Create exercise writes one custom row and hands its id to `onCreated`; nothing is written when
 * the sheet is closed.
 */
export function CreateExerciseSheet({
  open,
  initialName,
  onClose,
  onCreated,
}: CreateExerciseSheetProps) {
  useBackClose(open, onClose);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <CreateForm initialName={initialName} onCreated={onCreated} />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function CreateForm({
  initialName,
  onCreated,
}: Pick<CreateExerciseSheetProps, 'initialName' | 'onCreated'>) {
  const [name, setName] = useState(() =>
    Array.from(initialName).slice(0, EXERCISE_NAME_MAX).join(''),
  );
  const [equipment, setEquipment] = useState<string>('barbell');
  const [muscle, setMuscle] = useState<string>('chest');
  const [loadType, setLoadType] = useState<LoadType>('external');
  // Until the user picks a load type, it follows the equipment.
  const [loadTouched, setLoadTouched] = useState(false);
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);

  function onEquipment(value: string) {
    setEquipment(value);
    if (!loadTouched) setLoadType(value === 'body only' ? 'bodyweight' : 'external');
  }

  async function submit() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await createExercise(db, {
        name,
        equipment,
        primaryMuscle: muscle,
        loadType,
      });
      if (outcome.kind === 'created') {
        onCreated(outcome.exerciseId);
        return;
      }
      if (outcome.kind === 'duplicate') setError('duplicate');
      else if (outcome.kind === 'invalid' && name.trim() === '') setError('nameRequired');
      else setError('failed');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const nameError =
    error === 'nameRequired'
      ? exercisesCopy.create.nameRequired
      : error === 'duplicate'
        ? exercisesCopy.create.duplicate
        : null;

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
          {exercisesCopy.create.title}
        </Heading>
      </Drawer.Title>

      <Field.Root invalid={nameError !== null}>
        <Field.Label fontSize="13px" color="fg.muted">
          {exercisesCopy.create.name}
        </Field.Label>
        <Input
          value={name}
          maxLength={EXERCISE_NAME_MAX}
          onChange={(event) => {
            setName(event.currentTarget.value);
            setError(null);
          }}
          h="14"
          px="4"
          fontSize="16px"
          borderRadius="2xl"
          bg="bg"
          autoComplete="off"
        />
        <Field.ErrorText>{nameError}</Field.ErrorText>
      </Field.Root>

      <Field.Root>
        <Field.Label fontSize="13px" color="fg.muted">
          {exercisesCopy.create.equipment}
        </Field.Label>
        <NativeSelect.Root>
          <NativeSelect.Field
            value={equipment}
            onChange={(event) => onEquipment(event.currentTarget.value)}
            h="14"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg"
          >
            {EQUIPMENT_VALUES.map((value) => (
              <option key={value} value={value}>
                {equipmentLabel(value)}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Field.Root>

      <Field.Root>
        <Field.Label fontSize="13px" color="fg.muted">
          {exercisesCopy.create.muscle}
        </Field.Label>
        <NativeSelect.Root>
          <NativeSelect.Field
            value={muscle}
            onChange={(event) => setMuscle(event.currentTarget.value)}
            h="14"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg"
          >
            {MUSCLE_VALUES.map((value) => (
              <option key={value} value={value}>
                {muscleLabel(value)}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Field.Root>

      <Stack gap="2">
        <Text fontSize="13px" color="fg.muted">
          {exercisesCopy.create.loadType}
        </Text>
        <SegmentGroup.Root
          value={loadType}
          onValueChange={(details) => {
            if (!details.value) return;
            setLoadTouched(true);
            setLoadType(details.value as LoadType);
          }}
          aria-label={exercisesCopy.create.loadType}
          display="flex"
          w="full"
          size="lg"
        >
          <SegmentGroup.Indicator />
          {LOAD_TYPES.map((value) => (
            <SegmentGroup.Item key={value} value={value} flex="1" h="12" cursor="pointer">
              <SegmentGroup.ItemText fontSize="16px">
                {exercisesCopy.create[value]}
              </SegmentGroup.ItemText>
              <SegmentGroup.ItemHiddenInput />
            </SegmentGroup.Item>
          ))}
        </SegmentGroup.Root>
        {loadType === 'bodyweight' ? (
          <Text fontSize="13px" color="fg.muted">
            {exercisesCopy.create.bodyweightHelper}
          </Text>
        ) : null}
      </Stack>

      {error === 'failed' ? (
        <Text role="alert" fontSize="14px" color="danger.fg">
          {exercisesCopy.create.failed}
        </Text>
      ) : null}

      <Flex gap="2">
        <Drawer.CloseTrigger asChild position="static">
          <Button type="button" variant="outline" h="14" px="6">
            {exercisesCopy.create.back}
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
          {exercisesCopy.create.submit}
        </Button>
      </Flex>
    </Drawer.Body>
  );
}

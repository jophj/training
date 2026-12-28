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
import { requestBackup } from '../../app/backup/scheduler';
import { createExercise, updateExercise } from '../../app/commands/createExercise';
import { db, type Exercise } from '../../db/schema';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../../domain/exercises/types';
import { EXERCISE_NAME_MAX } from '../../domain/keys';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';
import { SheetBody, SheetFooter } from './SheetLayout';

const LOAD_TYPES = ['external', 'bodyweight'] as const;
type EditableExercise = Pick<Exercise, 'id' | 'name' | 'equipment' | 'primaryMuscle' | 'loadType'>;
type FormError = 'nameRequired' | 'duplicate' | 'failed' | null;

type FormMode =
  | { kind: 'create'; initialName: string; onCreated: (exerciseId: string) => void }
  | { kind: 'edit'; exercise: EditableExercise; onUpdated: (name: string) => void };

interface ExerciseFormSheetProps {
  open: boolean;
  onClose: () => void;
  mode: FormMode;
  /** Label of the button that leaves the form; names where it returns to. */
  backLabel?: string;
}

export function ExerciseFormSheet({
  open,
  onClose,
  mode,
  backLabel = exercisesCopy.create.back,
}: ExerciseFormSheetProps) {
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
            <ExerciseForm
              key={mode.kind === 'edit' ? mode.exercise.id : 'create'}
              mode={mode}
              backLabel={backLabel}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function ExerciseForm({ mode, backLabel }: { mode: FormMode; backLabel: string }) {
  const exercise = mode.kind === 'edit' ? mode.exercise : undefined;
  const [name, setName] = useState(() =>
    mode.kind === 'edit'
      ? mode.exercise.name
      : Array.from(mode.initialName).slice(0, EXERCISE_NAME_MAX).join(''),
  );
  const [equipment, setEquipment] = useState<string | null>(
    exercise ? exercise.equipment : 'barbell',
  );
  const [muscle, setMuscle] = useState<string>(exercise?.primaryMuscle ?? 'chest');
  const [loadType, setLoadType] = useState<Exercise['loadType']>(exercise?.loadType ?? 'external');
  // Follow equipment for new exercises until the user picks a load type.
  const [loadTouched, setLoadTouched] = useState(exercise !== undefined);
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);

  function onEquipment(value: string) {
    setEquipment(value === '' ? null : value);
    if (!loadTouched) setLoadType(value === 'body only' ? 'bodyweight' : 'external');
  }

  async function submit() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      const fields = { name, equipment, primaryMuscle: muscle, loadType };
      const outcome =
        mode.kind === 'edit'
          ? await updateExercise(db, mode.exercise.id, fields)
          : equipment !== null && loadType !== 'assisted'
            ? await createExercise(db, { ...fields, equipment, loadType })
            : ({ kind: 'invalid' } as const);
      if (mode.kind === 'edit' && outcome.kind === 'updated') {
        void requestBackup('exercise-change');
        mode.onUpdated(outcome.name);
        return;
      }
      if (mode.kind === 'create' && outcome.kind === 'created') {
        mode.onCreated(outcome.exerciseId);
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

  const legacyEquipment =
    exercise && !EQUIPMENT_VALUES.some((value) => value === exercise.equipment);
  const legacyMuscle = exercise && !MUSCLE_VALUES.some((value) => value === exercise.primaryMuscle);
  const loadTypes =
    exercise?.loadType === 'assisted' ? ([...LOAD_TYPES, 'assisted'] as const) : LOAD_TYPES;

  return (
    <>
      <SheetBody>
        <Drawer.Title asChild>
          <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
            {exercise ? exercisesCopy.edit.title : exercisesCopy.create.title}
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
              value={equipment ?? ''}
              onChange={(event) => onEquipment(event.currentTarget.value)}
              h="14"
              fontSize="16px"
              borderRadius="2xl"
              bg="bg"
            >
              {legacyEquipment ? (
                <option value={exercise.equipment ?? ''}>
                  {equipmentLabel(exercise.equipment)}
                </option>
              ) : null}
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
              {legacyMuscle ? (
                <option value={exercise.primaryMuscle}>
                  {muscleLabel(exercise.primaryMuscle)}
                </option>
              ) : null}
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
              setLoadType(details.value as Exercise['loadType']);
            }}
            aria-label={exercisesCopy.create.loadType}
            display="flex"
            w="full"
            size="lg"
          >
            <SegmentGroup.Indicator />
            {loadTypes.map((value) => (
              <SegmentGroup.Item key={value} value={value} flex="1" h="12" px="1" cursor="pointer">
                <SegmentGroup.ItemText fontSize="16px" whiteSpace="nowrap">
                  {value === 'assisted' ? exercisesCopy.edit.assisted : exercisesCopy.create[value]}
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
      </SheetBody>
      <SheetFooter>
        {error === 'failed' ? (
          <Text mb="4" role="alert" fontSize="14px" color="danger.fg">
            {exercisesCopy.create.failed}
          </Text>
        ) : null}
        <Flex {...actionRow}>
          <Drawer.CloseTrigger asChild position="static">
            <Button type="button" variant="outline" {...sheetCloseAction}>
              {backLabel}
            </Button>
          </Drawer.CloseTrigger>
          <Button
            type="button"
            colorPalette="accent"
            {...sheetPrimaryAction}
            disabled={busy}
            onClick={() => void submit()}
          >
            {exercise ? exercisesCopy.edit.submit : exercisesCopy.create.submit}
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

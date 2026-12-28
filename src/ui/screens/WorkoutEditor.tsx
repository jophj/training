import {
  Box,
  Button,
  chakra,
  Field,
  Flex,
  Heading,
  IconButton,
  Input,
  Menu,
  Portal,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import {
  type CreateTemplateOutcome,
  createTemplate,
  deleteTemplate,
  type UpdateTemplateOutcome,
  updateTemplate,
} from '../../app/commands/templates';
import { exportWorkouts } from '../../app/commands/workoutFile';
import { db, type Exercise } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { loadTemplate, type TemplateDetail } from '../../db/templateRepo';
import { cleanLabel, LABEL_MAX, normalizeKey } from '../../domain/keys';
import { moveItem } from '../../domain/lists';
import { saveExport } from '../../platform/fileExport';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackIcon, MoreIcon, PlusIcon } from '../components/icons';
import { equipmentLabel, exercisesCopy, muscleLabel } from '../copy/exercises';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';
import { useBackClose } from '../hooks/useBackClose';
import { useLeave } from '../hooks/useTrackedHashLocation';
import { ExerciseSearchSheet } from '../session/ExerciseSearchSheet';
import { headerActions, headerButton } from '../theme/actions';
import { insetBottom, insetTop } from '../theme/insets';
import { EditorExerciseRow, type RowButton } from '../workouts/EditorExerciseRow';

const NO_LABELS: string[] = [];
const ADD_ROW = 'add-row';
const FOCUS_SETTLE_MS = 400;

/** After a pick: the row's Move up, else Move down or Remove when Move up is disabled (a lone row). */
function rowFocusOrder(slotKey: string): readonly string[] {
  return [`${slotKey}:up`, `${slotKey}:down`, `${slotKey}:remove`];
}

interface DraftSlot {
  /** React key: survives moves; a client id for a row that has no stored slot yet. */
  key: string;
  /** The stored slotId of a loaded row; null for a row added in this editor. */
  slotId: string | null;
  exerciseId: string;
}

interface Draft {
  name: string;
  label: string;
  /** False while the label still mirrors the name (new workouts only, D-37). */
  labelTouched: boolean;
  slots: DraftSlot[];
}

type FieldErrors = { name: boolean; label: boolean; exercises: boolean };
const NO_ERRORS: FieldErrors = { name: false, label: false, exercises: false };

const EMPTY_DRAFT: Draft = { name: '', label: '', labelTouched: false, slots: [] };
const NO_EXERCISES: ReadonlyMap<string, Exercise> = new Map();
const LOADING = 'loading' as const;
const FAILED = 'error' as const;

let draftKeyCounter = 0;
function nextDraftKey(): string {
  draftKeyCounter += 1;
  return `draft-${draftKeyCounter}`;
}

interface EditorFormProps {
  /** The stored workout being edited; null on /workouts/new. */
  templateId: string | null;
  initial: Draft;
  initialExercises: ReadonlyMap<string, Exercise>;
}

/** A neutral screen for a workout that was deleted or never existed. */
function MissingWorkout() {
  const [, navigate] = useLocation();
  return (
    <Stack as="main" gap="4" px="4" pt={insetTop} pb={`calc(${insetBottom} + 16px)`} minH="100dvh">
      <Text fontSize="16px">{workoutsCopy.editor.missing}</Text>
      <Button
        type="button"
        colorPalette="gray"
        variant="subtle"
        onClick={() => navigate('/workouts', { replace: true })}
      >
        {workoutsCopy.editor.backToWorkouts}
      </Button>
    </Stack>
  );
}

function EditorForm({ templateId, initial, initialExercises }: EditorFormProps) {
  const leave = useLeave();
  const [, navigate] = useLocation();
  const isNew = templateId === null;
  const [draft, setDraft] = useState<Draft>(initial);
  const [known, setKnown] = useState<Map<string, Exercise>>(() => new Map(initialExercises));
  const [gone, setGone] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>(NO_ERRORS);
  const [saveFailed, setSaveFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [duplicateName, setDuplicateName] = useState<string | null>(null);
  const [pickFailed, setPickFailed] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const labelInput = useRef<HTMLInputElement>(null);
  const addRow = useRef<HTMLButtonElement>(null);
  // Every row button by `${slot.key}:${button}`; focus is placed here after a move or remove.
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
  const rowElements = useRef(new Map<string, HTMLDivElement>());
  const refocusTimer = useRef<number | undefined>(undefined);
  // The row a duplicate pick points at, outlined until the next edit.
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  // Candidates for the next focus, in order of preference (a disabled button cannot take focus).
  const [focusOrder, setFocusOrder] = useState<readonly string[] | null>(null);
  // The ref closes the gap between a tap and the next render (single-flight).
  const saving = useRef(false);
  const exporting = useRef(false);

  const recent = useLiveQuery(() => recentLabels(db), [], NO_LABELS);
  const currentKey = normalizeKey(draft.label);
  const draftExerciseIds = useMemo(() => draft.slots.map((slot) => slot.exerciseId), [draft.slots]);

  // Dirty: name, label or the ordered exercise ids differ from what was loaded; on a new workout,
  // anything entered at all.
  const dirty = isNew
    ? draft.name !== '' || draft.label !== '' || draft.slots.length > 0
    : cleanLabel(draft.name) !== cleanLabel(initial.name) ||
      cleanLabel(draft.label) !== cleanLabel(initial.label) ||
      draft.slots.length !== initial.slots.length ||
      draft.slots.some((slot, index) => slot.exerciseId !== initial.slots[index]?.exerciseId);

  // Android Back asks before discarding. The registry pops the handler before it runs, so the guard
  // must register again once the dialog is closed (Keep editing); the dialog has its own handler.
  useBackClose(dirty && !discardOpen, () => setDiscardOpen(true));
  useBackClose(menuOpen, () => setMenuOpen(false));

  function onBack() {
    if (dirty) setDiscardOpen(true);
    else leave();
  }

  function closeDelete() {
    setDeleteOpen(false);
    setDeleteFailed(false);
  }

  async function confirmDelete() {
    if (templateId === null) return;
    setDeleteFailed(false);
    const outcome = await deleteTemplate(db, templateId);
    if (outcome.kind === 'failed') {
      setDeleteFailed(true);
      return;
    }
    // Already gone elsewhere (not_found) lands in the same place; sessions are never touched (D-04).
    if (outcome.kind === 'deleted') void requestBackup('workout-change');
    navigate('/workouts', { replace: true });
  }

  /**
   * Exports the stored workout (what Save last wrote), not unsaved edits. The share sheet or the
   * download is the feedback; only a failure shows a line.
   */
  async function onExport() {
    if (templateId === null || exporting.current) return;
    exporting.current = true;
    try {
      const { fileName, json, count } = await exportWorkouts(db, [templateId]);
      if (count === 0) {
        setExportFailed(true);
        return;
      }
      await saveExport(fileName, json, workoutsCopy.file.shareTitle);
    } catch {
      setExportFailed(true);
    } finally {
      exporting.current = false;
    }
  }

  /** Any edit clears the duplicate outline and its note, and a failed pick's or export's line. */
  function clearHint() {
    setExportFailed(false);
    setHighlightedKey(null);
    setDuplicateName(null);
    setPickFailed(false);
  }

  function setName(name: string) {
    clearHint();
    setDraft((current) => ({
      ...current,
      name,
      label: current.labelTouched ? current.label : name,
    }));
    setErrors((current) => ({ ...current, name: false }));
  }

  function setLabel(label: string) {
    clearHint();
    setDraft((current) => ({ ...current, label, labelTouched: true }));
    setErrors((current) => ({ ...current, label: false }));
  }

  function registerButton(slotKey: string, button: RowButton) {
    const id = `${slotKey}:${button}`;
    return (element: HTMLButtonElement | null) => {
      if (element) rowButtons.current.set(id, element);
      else rowButtons.current.delete(id);
    };
  }

  function registerRow(slotKey: string) {
    return (element: HTMLDivElement | null) => {
      if (element) rowElements.current.set(slotKey, element);
      else rowElements.current.delete(slotKey);
    };
  }

  // Focus follows the edit once the new rows are rendered.
  useEffect(() => {
    if (focusOrder === null) return;
    for (const id of focusOrder) {
      const target = id === ADD_ROW ? addRow.current : rowButtons.current.get(id);
      if (target && !target.disabled) {
        target.focus();
        // A closing sheet hands focus back to the Add row after its exit; take it again if so.
        window.clearTimeout(refocusTimer.current);
        refocusTimer.current = window.setTimeout(() => {
          const active = document.activeElement;
          if (active === document.body || active === addRow.current) target.focus();
        }, FOCUS_SETTLE_MS);
        break;
      }
    }
    setFocusOrder(null);
  }, [focusOrder]);

  useEffect(() => () => window.clearTimeout(refocusTimer.current), []);

  function moveSlot(index: number, direction: 'up' | 'down') {
    const next = moveItem(draft.slots, index, direction);
    const moved = draft.slots[index];
    if (next === draft.slots || moved === undefined) return;
    clearHint();
    const position = next.indexOf(moved);
    const name = known.get(moved.exerciseId)?.name ?? sessionCopy.card.unknownExercise;
    setDraft((current) => ({ ...current, slots: [...next] }));
    setAnnouncement(sessionCopy.reorder.moved(name, position + 1, next.length));
    // The button that became disabled hands focus to the other arrow.
    const other = direction === 'up' ? 'down' : 'up';
    setFocusOrder([`${moved.key}:${direction}`, `${moved.key}:${other}`]);
  }

  function removeSlot(index: number) {
    const next = draft.slots.filter((_, position) => position !== index);
    const after = next[index] ?? next[index - 1];
    clearHint();
    setDraft((current) => ({ ...current, slots: next }));
    setFocusOrder([after ? `${after.key}:remove` : ADD_ROW]);
  }

  async function onPick(exerciseId: string) {
    setSearchOpen(false);
    const listed = draft.slots.find((slot) => slot.exerciseId === exerciseId);
    if (listed) {
      // One exercise appears at most once in a workout (D-05): point at its row instead.
      setDuplicateName(known.get(exerciseId)?.name ?? sessionCopy.card.unknownExercise);
      setHighlightedKey(listed.key);
      rowElements.current
        .get(listed.key)
        ?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      setFocusOrder(rowFocusOrder(listed.key));
      return;
    }
    clearHint();
    let row: Exercise | undefined;
    try {
      row = await db.exercises.get(exerciseId);
    } catch (error) {
      // Only the error name is logged: never an exercise name. The pick is not added.
      console.warn('Exercise could not be read:', error instanceof Error ? error.name : 'Error');
      setPickFailed(true);
      return;
    }
    if (row) setKnown((current) => new Map(current).set(row.id, row));
    const key = nextDraftKey();
    setDraft((current) =>
      current.slots.some((slot) => slot.exerciseId === exerciseId)
        ? current
        : {
            ...current,
            slots: [...current.slots, { key, slotId: null, exerciseId }],
          },
    );
    setErrors((current) => ({ ...current, exercises: false }));
    setFocusOrder(rowFocusOrder(key));
  }

  async function onSave() {
    if (saving.current) return;
    const name = cleanLabel(draft.name);
    const label = cleanLabel(draft.label);
    const next: FieldErrors = {
      name: name === '',
      label: label === '',
      exercises: draft.slots.length === 0,
    };
    setSaveFailed(false);
    setErrors(next);
    if (next.name || next.label || next.exercises) {
      if (next.name) nameInput.current?.focus();
      else if (next.label) labelInput.current?.focus();
      else addRow.current?.focus();
      return;
    }

    saving.current = true;
    setRunning(true);
    try {
      const outcome: CreateTemplateOutcome | UpdateTemplateOutcome =
        templateId === null
          ? await createTemplate(db, {
              name,
              label,
              exerciseIds: draft.slots.map((slot) => slot.exerciseId),
            })
          : await updateTemplate(db, templateId, {
              name,
              label,
              slots: draft.slots.map((slot) => ({
                slotId: slot.slotId,
                exerciseId: slot.exerciseId,
              })),
            });
      if (outcome.kind === 'created' || outcome.kind === 'updated') {
        void requestBackup('workout-change');
        setAnnouncement(workoutsCopy.editor.saved(name));
        leave();
      } else if (outcome.kind === 'unchanged') {
        // Nothing differs from the stored workout: leave without a write or a backup.
        leave();
      } else if (outcome.kind === 'not_found') {
        setGone(true);
      } else if (outcome.kind === 'invalid_name') {
        setErrors({ ...NO_ERRORS, name: true });
        nameInput.current?.focus();
      } else if (outcome.kind === 'invalid_label') {
        setErrors({ ...NO_ERRORS, label: true });
        labelInput.current?.focus();
      } else if (outcome.kind === 'no_exercises') {
        setErrors({ ...NO_ERRORS, exercises: true });
      } else {
        setSaveFailed(true);
      }
    } finally {
      saving.current = false;
      setRunning(false);
    }
  }

  if (gone) return <MissingWorkout />;

  return (
    <Flex direction="column" h="100dvh">
      <Box as="header" pt={insetTop} px="4" pb="2">
        <Flex align="center" gap="2" wrap="wrap">
          <IconButton
            variant="ghost"
            boxSize="12"
            borderRadius="full"
            flexShrink="0"
            color="fg"
            aria-label={workoutsCopy.editor.back}
            onClick={onBack}
          >
            <BackIcon />
          </IconButton>
          <Flex {...headerActions}>
            <Button
              type="button"
              colorPalette="accent"
              {...headerButton}
              px="5"
              borderRadius="full"
              disabled={running}
              onClick={() => void onSave()}
            >
              {workoutsCopy.editor.save}
            </Button>
            {isNew ? null : (
              <Menu.Root
                open={menuOpen}
                onOpenChange={(details) => {
                  if (details.open) setExportFailed(false);
                  setMenuOpen(details.open);
                }}
                positioning={{ placement: 'bottom-end' }}
              >
                <Menu.Trigger asChild>
                  <IconButton
                    type="button"
                    variant="ghost"
                    color="fg.muted"
                    boxSize="12"
                    borderRadius="full"
                    flexShrink="0"
                    aria-label={workoutsCopy.editor.menu}
                  >
                    <MoreIcon />
                  </IconButton>
                </Menu.Trigger>
                <Portal>
                  <Menu.Positioner>
                    <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                      <Menu.Item
                        value="export"
                        minH="12"
                        px="4"
                        fontSize="16px"
                        fontWeight="semibold"
                        color="fg"
                        cursor="pointer"
                        onSelect={() => {
                          setMenuOpen(false);
                          void onExport();
                        }}
                      >
                        {workoutsCopy.editor.exportWorkout}
                      </Menu.Item>
                      <Menu.Item
                        value="delete"
                        minH="12"
                        px="4"
                        fontSize="16px"
                        fontWeight="semibold"
                        color="danger.fg"
                        cursor="pointer"
                        onSelect={() => {
                          setMenuOpen(false);
                          setDeleteOpen(true);
                        }}
                      >
                        {workoutsCopy.editor.deleteWorkout.menuItem}
                      </Menu.Item>
                    </Menu.Content>
                  </Menu.Positioner>
                </Portal>
              </Menu.Root>
            )}
          </Flex>
        </Flex>
        <Heading
          as="h1"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          pt="2"
          overflowWrap="anywhere"
        >
          {isNew ? workoutsCopy.editor.titleNew : workoutsCopy.editor.titleEdit}
        </Heading>
        {saveFailed ? (
          <Text role="alert" fontSize="13px" color="danger.fg" pt="1">
            {workoutsCopy.editor.saveFailed}
          </Text>
        ) : null}
        {exportFailed ? (
          <Text role="alert" fontSize="13px" color="danger.fg" pt="1">
            {workoutsCopy.editor.exportFailed}
          </Text>
        ) : null}
      </Box>

      <Stack
        as="main"
        flex="1"
        minH="0"
        overflowY="auto"
        px="4"
        pt="2"
        pb={`calc(${insetBottom} + 16px)`}
        gap="4"
      >
        <Field.Root invalid={errors.name}>
          <Field.Label fontSize="13px" color="fg.muted">
            {workoutsCopy.editor.nameLabel}
          </Field.Label>
          <Input
            ref={nameInput}
            autoFocus={isNew}
            value={draft.name}
            maxLength={LABEL_MAX}
            onChange={(event) => setName(event.currentTarget.value)}
            onBlur={() => setName(draft.name.trim().replace(/\s+/g, ' '))}
            placeholder={workoutsCopy.editor.namePlaceholder}
            h="14"
            px="4"
            fontSize="16px"
            borderRadius="2xl"
            bg="bg.panel"
            autoComplete="off"
          />
          <Field.ErrorText>{workoutsCopy.editor.nameRequired}</Field.ErrorText>
        </Field.Root>

        <Stack gap="2">
          <Field.Root invalid={errors.label}>
            <Field.Label fontSize="13px" color="fg.muted">
              {workoutsCopy.editor.labelLabel}
            </Field.Label>
            <Input
              ref={labelInput}
              value={draft.label}
              maxLength={LABEL_MAX}
              onChange={(event) => setLabel(event.currentTarget.value)}
              onBlur={() =>
                setDraft((current) => ({
                  ...current,
                  label: current.label.trim().replace(/\s+/g, ' '),
                }))
              }
              placeholder={workoutsCopy.editor.namePlaceholder}
              h="14"
              px="4"
              fontSize="16px"
              borderRadius="2xl"
              bg="bg.panel"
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
        </Stack>

        <Stack gap="2">
          <Flex align="baseline" gap="2">
            <Heading as="h2" fontFamily="heading" fontSize="16px" fontWeight="semibold">
              {workoutsCopy.editor.exercisesHeading}
            </Heading>
            <Text fontSize="13px" color="fg.muted">
              {draft.slots.length}
            </Text>
          </Flex>
          {draft.slots.length === 0 ? (
            <Text fontSize="13px" color="fg.muted">
              {workoutsCopy.editor.exercisesEmpty}
            </Text>
          ) : (
            <Stack gap="2">
              {draft.slots.map((slot, index) => {
                const exercise = known.get(slot.exerciseId);
                return (
                  <EditorExerciseRow
                    key={slot.key}
                    name={exercise ? exercise.name : sessionCopy.card.unknownExercise}
                    meta={
                      exercise
                        ? exercisesCopy.search.meta(
                            equipmentLabel(exercise.equipment),
                            muscleLabel(exercise.primaryMuscle),
                          )
                        : null
                    }
                    index={index}
                    total={draft.slots.length}
                    highlighted={highlightedKey === slot.key}
                    rowRef={registerRow(slot.key)}
                    onMove={(direction) => moveSlot(index, direction)}
                    onRemove={() => removeSlot(index)}
                    buttonRefs={{
                      up: registerButton(slot.key, 'up'),
                      down: registerButton(slot.key, 'down'),
                      remove: registerButton(slot.key, 'remove'),
                    }}
                  />
                );
              })}
            </Stack>
          )}
          <Field.Root invalid={errors.exercises}>
            <chakra.button
              ref={addRow}
              type="button"
              onClick={() => setSearchOpen(true)}
              display="flex"
              alignItems="center"
              justifyContent="center"
              gap="2"
              w="full"
              h="14"
              borderRadius="2xl"
              borderWidth="1px"
              borderStyle="dashed"
              borderColor="border.emphasized"
              fontSize="16px"
              fontWeight="semibold"
              cursor="pointer"
              touchAction="manipulation"
            >
              <PlusIcon />
              {workoutsCopy.editor.addExercise}
            </chakra.button>
            <Field.ErrorText>{workoutsCopy.editor.exercisesRequired}</Field.ErrorText>
          </Field.Root>
          {duplicateName === null ? null : (
            <Text role="status" fontSize="13px" color="fg.muted">
              {workoutsCopy.editor.duplicate(duplicateName)}
            </Text>
          )}
          {pickFailed ? (
            <Text role="alert" fontSize="13px" color="danger.fg">
              {workoutsCopy.editor.pickFailed}
            </Text>
          ) : null}
        </Stack>
      </Stack>

      <VisuallyHidden role="status" aria-live="polite">
        {announcement}
      </VisuallyHidden>
      <ExerciseSearchSheet
        open={searchOpen}
        mode="workout"
        sessionExerciseIds={draftExerciseIds}
        error={null}
        onSelect={(exerciseId) => void onPick(exerciseId)}
        onClose={() => setSearchOpen(false)}
      />
      <ConfirmDialog
        open={discardOpen}
        title={workoutsCopy.editor.discard.title}
        body={
          isNew
            ? workoutsCopy.editor.discard.bodyNew
            : workoutsCopy.editor.discard.bodyExisting(initial.name)
        }
        cancelLabel={workoutsCopy.editor.discard.keep}
        confirmLabel={workoutsCopy.editor.discard.confirm}
        tone="danger"
        onConfirm={leave}
        onCancel={() => setDiscardOpen(false)}
      />
      {isNew ? null : (
        <ConfirmDialog
          open={deleteOpen}
          title={workoutsCopy.editor.deleteWorkout.title(initial.name)}
          body={workoutsCopy.editor.deleteWorkout.body}
          cancelLabel={workoutsCopy.editor.deleteWorkout.keep}
          confirmLabel={workoutsCopy.editor.deleteWorkout.confirm}
          tone="danger"
          onConfirm={confirmDelete}
          onCancel={closeDelete}
          error={deleteFailed ? workoutsCopy.editor.deleteWorkout.failed : null}
        />
      )}
    </Flex>
  );
}

/** Loads a stored workout once, then hands the editor a draft that later live updates never touch. */
function ExistingWorkout({ templateId }: { templateId: string }) {
  const result = useLiveQuery(
    async () => {
      try {
        return await loadTemplate(db, templateId);
      } catch {
        return FAILED;
      }
    },
    [templateId],
    LOADING,
  );
  // Seeded once (Pattern 9): a later emission, for example this very Save, must not overwrite typing.
  const seed = useRef<TemplateDetail | null>(null);
  if (seed.current === null && result !== LOADING && result !== FAILED && result !== null) {
    seed.current = result;
  }

  if (seed.current !== null) {
    const { template, exercises } = seed.current;
    return (
      <EditorForm
        templateId={templateId}
        initial={{
          name: template.name,
          label: template.label,
          labelTouched: true,
          slots: template.slots.map((slot) => ({
            key: slot.slotId,
            slotId: slot.slotId,
            exerciseId: slot.exerciseId,
          })),
        }}
        initialExercises={exercises}
      />
    );
  }
  if (result === FAILED) {
    return (
      <Stack as="main" px="4" pt={insetTop} minH="100dvh">
        <Text role="alert" fontSize="16px">
          {workoutsCopy.editor.loadFailed}
        </Text>
      </Stack>
    );
  }
  if (result === null) return <MissingWorkout />;
  return null;
}

/** `#/workouts/new` and `#/workouts/:templateId`: one full-screen editor for both. */
export function WorkoutEditor() {
  const { templateId } = useParams<{ templateId?: string }>();
  if (templateId === undefined) {
    return <EditorForm templateId={null} initial={EMPTY_DRAFT} initialExercises={NO_EXERCISES} />;
  }
  return <ExistingWorkout key={templateId} templateId={templateId} />;
}

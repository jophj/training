import {
  Box,
  Button,
  chakra,
  Drawer,
  Flex,
  Grid,
  Heading,
  IconButton,
  Portal,
  SegmentGroup,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import {
  addSetToPastSession,
  deleteSet,
  type SetPatch,
  updateSet,
} from '../../app/commands/historyEdit';
import { deleteLiveSet, updateLiveSet } from '../../app/commands/liveSetEdit';
import { db, type LoadType, type SetEntry, type SetKind } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { newId } from '../../domain/ids';
import { prefillSet } from '../../domain/session/prefill';
import { nextSetIndex, stickyKind } from '../../domain/session/sets';
import {
  formatKg,
  formatRir,
  KG_ITEMS,
  KG_STEP_CENTI,
  kgIndex,
  REPS_ITEMS,
  RIR_ITEMS,
  repsIndex,
  rirIndex,
} from '../../domain/units';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TrashIcon } from '../components/icons';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { Wheel, type WheelHandle } from '../components/Wheel';
import { historyCopy } from '../copy/history';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';

// Stable (module-level) formatters: the wheel memoises its items on them. Same wheels as the
// Log-a-set sheet, so a value reads the same in both.
const kgFormat = (index: number) => formatKg(index * KG_STEP_CENTI);
const repsFormat = (index: number) => String(index + 1);
const rirFormat = (index: number) => formatRir(index);
const kgValueText = (index: number) => loggingCopy.valueText.kg(kgFormat(index));
const addedKgValueText = (index: number) => loggingCopy.valueText.addedKg(kgFormat(index));
const repsValueText = (index: number) => loggingCopy.valueText.reps(index + 1);
const rirValueText = (index: number) => loggingCopy.valueText.rir(rirFormat(index));
const kgNumeric = (index: number) => (index * KG_STEP_CENTI) / 100;
const repsNumeric = (index: number) => index + 1;
const rirNumeric = (index: number) => index / 2;

const KIND_ORDER: readonly SetKind[] = ['normal', 'warmup', 'drop'];

type Indexes = { kg: number; reps: number; rir: number };

export interface EditSetSheetProps {
  open: boolean;
  mode: 'edit' | 'add';
  card: SessionCard;
  /** The set being edited (edit mode). */
  set?: SetEntry;
  /**
   * Where the set lives: a finished session in History (default) or the live session. The live
   * scope is edit-only.
   */
  scope?: 'history' | 'live';
  /**
   * Every set of the session. In the history scope one set means deleting it deletes the session;
   * the live scope never deletes the session.
   */
  sessionSetCount: number;
  onClose: () => void;
  /** After a write, before the sheet closes. `sessionDeleted` is true when the session is gone. */
  onDone: (announcement: string, sessionDeleted: boolean) => void;
}

/** The row focus returns to when the sheet closes: the edited set, or the one just added. */
function setRow(id: string | null): HTMLElement | null {
  if (id === null) return null;
  for (const element of document.querySelectorAll<HTMLElement>('[data-set-id]')) {
    if (element.dataset.setId === id) return element;
  }
  return null;
}

/**
 * Edits one past set, or adds one to a card of a past session. Three wheels and a set type as in
 * the Log-a-set sheet; Save waits for every wheel to come to rest. Edit mode writes only the fields
 * whose wheel or type changed (an off-grid imported value is never rounded) and never a timestamp;
 * it also holds the delete button. No rest timer starts from here. In the live scope it edits a set
 * of the active session through the live-session commands and requests no backup (logging a set
 * requests none either); deleting a set there renumbers the card's later sets and never deletes
 * the session.
 */
export function EditSetSheet({
  open,
  mode,
  card,
  set,
  scope = 'history',
  sessionSetCount,
  onClose,
  onDone,
}: EditSetSheetProps) {
  useBackClose(open, onClose);
  // Each open gets its own body (its own set id, wheel positions and snapshot of the card).
  const [wasOpen, setWasOpen] = useState(open);
  const [openCount, setOpenCount] = useState(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount((count) => count + 1);
  }
  const focusId = useRef<string | null>(null);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      finalFocusEl={() => setRow(focusId.current)}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <EditSetBody
              key={openCount}
              mode={mode}
              card={card}
              set={set}
              scope={scope}
              sessionSetCount={sessionSetCount}
              focusId={focusId}
              onClose={onClose}
              onDone={onDone}
            />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps extends Omit<EditSetSheetProps, 'open' | 'scope'> {
  scope: 'history' | 'live';
  focusId: { current: string | null };
}

/** Mounted once per open: the card and set are read as they were when the sheet opened. */
function EditSetBody({
  mode,
  card,
  set,
  scope,
  sessionSetCount,
  focusId,
  onClose,
  onDone,
}: BodyProps) {
  const opening = useRef({ card, set });
  const openedCard = opening.current.card;
  const openedSet = opening.current.set;
  const name = openedCard.exercise?.name ?? sessionCopy.card.unknownExercise;
  const loadType: LoadType = openedCard.exercise?.loadType ?? 'external';
  const bodyweight = loadType === 'bodyweight';
  const editing = mode === 'edit' && openedSet !== undefined;
  // Set numbers are positions on the card, the same numbers the rows show.
  const position = editing ? openedCard.sets.findIndex((entry) => entry.id === openedSet.id) : -1;
  const number = editing ? Math.max(position, 0) + 1 : openedCard.sets.length + 1;
  // Minted when the sheet opens: a double tap or a retry returns `duplicate` and never writes twice.
  const [newSetId] = useState(newId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleting = useRef(false);

  useEffect(() => {
    focusId.current = editing ? openedSet.id : newSetId;
  }, [focusId, editing, openedSet, newSetId]);

  // Where the wheels open and where the prefill line says it came from.
  const [start] = useState(() => {
    if (editing) {
      return {
        indexes: {
          kg: kgIndex(openedSet.weightCentikg),
          reps: repsIndex(openedSet.reps),
          rir: rirIndex(openedSet.rirHalves),
        } satisfies Indexes,
        kind: openedSet.kind,
        line: null as string | null,
      };
    }
    const prefill = prefillSet({
      lastTimeSets: [],
      sessionSets: openedCard.sets,
      setIndex: nextSetIndex(openedCard.sets),
      exercise: openedCard.exercise,
    });
    return {
      indexes: {
        kg: kgIndex(prefill.weightCentikg),
        reps: repsIndex(prefill.reps),
        rir: rirIndex(prefill.rirHalves),
      } satisfies Indexes,
      kind: stickyKind(openedCard.sets),
      line:
        openedCard.sets.length > 0
          ? historyCopy.editSet.prefillPrevious(openedCard.sets.length)
          : historyCopy.editSet.prefillDefault,
    };
  });

  const kgRef = useRef<WheelHandle>(null);
  const repsRef = useRef<WheelHandle>(null);
  const rirRef = useRef<WheelHandle>(null);
  const [kind, setKind] = useState<SetKind>(start.kind);
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const writing = useRef(false);
  const movingWheels = useRef(new Set<string>());

  const track = useCallback((key: string, isMoving: boolean) => {
    if (isMoving) movingWheels.current.add(key);
    else movingWheels.current.delete(key);
    setMoving(movingWheels.current.size > 0);
  }, []);
  const onKgMoving = useCallback((value: boolean) => track('kg', value), [track]);
  const onRepsMoving = useCallback((value: boolean) => track('reps', value), [track]);
  const onRirMoving = useCallback((value: boolean) => track('rir', value), [track]);

  /** The wheel indexes once every wheel is at rest; null when a wheel is missing. */
  async function readWheels(): Promise<Indexes | null> {
    const handles = [kgRef.current, repsRef.current, rirRef.current].filter(
      (handle): handle is WheelHandle => handle !== null,
    );
    if (handles.length !== 3) return null;
    // Wait until every wheel has stopped, then read all three: no wheel is read while another is
    // still coming to rest. Repeat if a wheel was touched again while waiting.
    for (let round = 0; round < 3; round += 1) {
      await Promise.all(handles.map((handle) => handle.readSettled()));
      if (!handles.some((handle) => handle.isMoving())) break;
    }
    const [kg = 0, reps = 0, rir = 0] = await Promise.all(
      handles.map((handle) => handle.readSettled()),
    );
    return { kg, reps, rir };
  }

  async function onSave() {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const read = await readWheels();
      if (read === null) {
        setFailed(true);
        return;
      }
      if (editing) {
        // Only what the user moved: a wheel left alone keeps the stored value, even one that is
        // off the wheel grid.
        const patch: SetPatch = {};
        if (read.kg !== start.indexes.kg) patch.weightCentikg = read.kg * KG_STEP_CENTI;
        if (read.reps !== start.indexes.reps) patch.reps = read.reps + 1;
        if (read.rir !== start.indexes.rir) patch.rirHalves = read.rir;
        if (kind !== openedSet.kind) patch.kind = kind;
        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }
        const outcome =
          scope === 'live'
            ? await updateLiveSet(db, openedSet.id, patch)
            : await updateSet(db, openedSet.id, patch);
        if (outcome.kind === 'updated') {
          if (scope === 'history') void requestBackup('history-edit');
          onDone(historyCopy.detail.announce.updated(number), false);
          onClose();
        } else if (
          outcome.kind === 'unchanged' ||
          outcome.kind === 'not_found' ||
          outcome.kind === 'session_active' ||
          outcome.kind === 'not_active'
        ) {
          // Nothing to write, or the set or session changed under the sheet: the screen shows it.
          onClose();
        } else {
          setFailed(true);
        }
        return;
      }
      const outcome = await addSetToPastSession(db, {
        id: newSetId,
        sessionExerciseId: openedCard.sessionExercise.id,
        weightCentikg: read.kg * KG_STEP_CENTI,
        reps: read.reps + 1,
        rirHalves: read.rir,
        kind,
      });
      if (outcome.kind === 'added') {
        void requestBackup('history-edit');
        onDone(historyCopy.detail.announce.added(number), false);
        onClose();
      } else if (
        outcome.kind === 'duplicate' ||
        outcome.kind === 'not_found' ||
        outcome.kind === 'session_active'
      ) {
        onClose();
      } else {
        setFailed(true);
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }

  // In the live scope one set never means deleting the session, so the per-set dialog always shows.
  const onlySet = scope === 'history' && sessionSetCount === 1;

  async function onConfirmDelete() {
    if (!editing || deleting.current) return;
    deleting.current = true;
    setDeleteError(null);
    try {
      const outcome =
        scope === 'live'
          ? await deleteLiveSet(db, openedSet.id)
          : await deleteSet(db, openedSet.id);
      if (outcome.kind === 'deleted') {
        if (scope === 'history') void requestBackup('history-edit');
        setConfirmOpen(false);
        onDone(historyCopy.detail.announce.deleted, false);
        onClose();
      } else if (outcome.kind === 'session_deleted') {
        void requestBackup('history-edit');
        setConfirmOpen(false);
        onDone('', true);
        onClose();
      } else if (
        outcome.kind === 'not_found' ||
        outcome.kind === 'session_active' ||
        outcome.kind === 'not_active'
      ) {
        setConfirmOpen(false);
        onClose();
      } else {
        setDeleteError(
          onlySet ? historyCopy.dialogs.deleteSession.failed : historyCopy.dialogs.deleteSet.failed,
        );
      }
    } finally {
      deleting.current = false;
    }
  }

  const dialogLabels = onlySet ? historyCopy.dialogs.deleteOnlySet : historyCopy.dialogs.deleteSet;
  const spokenLoad = editing ? formatLoad(loadType, openedSet.weightCentikg) : '';

  return (
    <>
      <SheetBody>
        <Stack gap="1">
          <Flex align="center" gap="2">
            <Drawer.Title asChild>
              <Heading
                as="h2"
                fontFamily="heading"
                fontSize="20px"
                fontWeight="semibold"
                flex="1"
                minW="0"
                overflowWrap="anywhere"
              >
                {loggingCopy.sheet.title(name, number)}
              </Heading>
            </Drawer.Title>
            {editing ? (
              <IconButton
                type="button"
                variant="ghost"
                boxSize="12"
                borderRadius="full"
                flexShrink="0"
                color="fg.muted"
                aria-label={historyCopy.editSet.deleteLabel(number)}
                onClick={() => {
                  setDeleteError(null);
                  setConfirmOpen(true);
                }}
              >
                <TrashIcon />
              </IconButton>
            ) : null}
          </Flex>
          {start.line === null ? null : (
            <Text fontSize="13px" color="fg.muted">
              {start.line}
            </Text>
          )}
        </Stack>

        <Box position="relative">
          <Box
            position="absolute"
            left="0"
            right="0"
            top="calc(24px + (100% - 24px) / 2 - 28px)"
            h="56px"
            bg="bg.muted"
            borderWidth="1px"
            borderColor="border.emphasized"
            borderRadius="16px"
            pointerEvents="none"
          />
          <Grid templateColumns="repeat(3, minmax(0, 1fr))" gap="2" position="relative">
            <Wheel
              ref={kgRef}
              label={bodyweight ? loggingCopy.columns.addedKg : loggingCopy.columns.kg}
              ariaName={bodyweight ? loggingCopy.wheelNames.addedKg : loggingCopy.wheelNames.kg}
              count={KG_ITEMS}
              allowMomentum
              initialIndex={start.indexes.kg}
              format={kgFormat}
              valueText={bodyweight ? addedKgValueText : kgValueText}
              numeric={kgNumeric}
              onMovingChange={onKgMoving}
            />
            <Wheel
              ref={repsRef}
              label={loggingCopy.columns.reps}
              ariaName={loggingCopy.wheelNames.reps}
              count={REPS_ITEMS}
              initialIndex={start.indexes.reps}
              format={repsFormat}
              valueText={repsValueText}
              numeric={repsNumeric}
              onMovingChange={onRepsMoving}
            />
            <Wheel
              ref={rirRef}
              label={loggingCopy.columns.rir}
              ariaName={loggingCopy.wheelNames.rir}
              count={RIR_ITEMS}
              initialIndex={start.indexes.rir}
              format={rirFormat}
              valueText={rirValueText}
              numeric={rirNumeric}
              onMovingChange={onRirMoving}
            />
          </Grid>
        </Box>

        <SegmentGroup.Root
          value={kind}
          onValueChange={(details) => {
            if (details.value) setKind(details.value as SetKind);
          }}
          aria-label={loggingCopy.setType}
          display="flex"
          w="full"
          size="lg"
        >
          <SegmentGroup.Indicator />
          {KIND_ORDER.map((value) => (
            <SegmentGroup.Item key={value} value={value} flex="1" h="12" px="1" cursor="pointer">
              <SegmentGroup.ItemText fontSize="16px" whiteSpace="nowrap">
                {loggingCopy.kinds[value]}
              </SegmentGroup.ItemText>
              <SegmentGroup.ItemHiddenInput />
            </SegmentGroup.Item>
          ))}
        </SegmentGroup.Root>

        <Flex columnGap="4" rowGap="1" wrap="wrap">
          <Text fontSize="13px" color="fg.muted">
            {loggingCopy.hintSwipe}
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {loggingCopy.hintRir}
          </Text>
        </Flex>
      </SheetBody>
      <SheetFooter>
        {failed ? (
          <Text mb="4" fontSize="13px" color="danger.fg" role="alert">
            {loggingCopy.failed}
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
            <chakra.span opacity={moving ? 0.6 : 1}>
              {editing ? historyCopy.editSet.save : historyCopy.editSet.add(number)}
            </chakra.span>
          </Button>
        </Flex>
      </SheetFooter>

      {editing ? (
        <ConfirmDialog
          open={confirmOpen}
          title={
            onlySet
              ? historyCopy.dialogs.deleteOnlySet.title
              : historyCopy.dialogs.deleteSet.title(number)
          }
          body={
            onlySet
              ? historyCopy.dialogs.deleteOnlySet.body
              : historyCopy.dialogs.deleteSet.body(
                  name,
                  number,
                  spokenLoad,
                  openedSet.reps,
                  formatRir(openedSet.rirHalves),
                )
          }
          cancelLabel={dialogLabels.keep}
          confirmLabel={dialogLabels.confirm}
          tone="danger"
          error={deleteError}
          onConfirm={onConfirmDelete}
          onCancel={() => setConfirmOpen(false)}
        />
      ) : null}
    </>
  );
}

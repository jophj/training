import {
  Box,
  Button,
  chakra,
  Drawer,
  Flex,
  Grid,
  Heading,
  Portal,
  SegmentGroup,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useCallback, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { type SetPatch, updateSet } from '../../app/commands/historyEdit';
import { db, type LoadType, type SetEntry, type SetKind } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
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
import { Wheel, type WheelHandle } from '../components/Wheel';
import { historyCopy } from '../copy/history';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom } from '../theme/insets';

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
  /** Every set of the session: one means deleting this set deletes the session. */
  sessionSetCount: number;
  onClose: () => void;
  /** After a write, before the sheet closes. `sessionDeleted` is true when the session is gone. */
  onDone: (announcement: string, sessionDeleted: boolean) => void;
}

/** The row focus returns to when the sheet closes: the edited set. */
function setRow(id: string | null): HTMLElement | null {
  if (id === null) return null;
  for (const element of document.querySelectorAll<HTMLElement>('[data-set-id]')) {
    if (element.dataset.setId === id) return element;
  }
  return null;
}

/**
 * Edits one past set. Three wheels and a set type as in the Log-a-set sheet; Save waits for every
 * wheel to come to rest. It writes only the fields whose wheel or type changed (an off-grid
 * imported value is never rounded) and never a timestamp. No rest timer starts from here.
 */
export function EditSetSheet({ open, card, set, onClose, onDone }: EditSetSheetProps) {
  useBackClose(open, onClose);
  // Each open gets its own body (its own wheel positions and snapshot of the card).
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
      finalFocusEl={() => setRow(set?.id ?? null)}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <EditSetBody key={openCount} card={card} set={set} onClose={onClose} onDone={onDone} />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps {
  card: SessionCard;
  set?: SetEntry;
  onClose: () => void;
  onDone: (announcement: string, sessionDeleted: boolean) => void;
}

/** Mounted once per open: the card and set are read as they were when the sheet opened. */
function EditSetBody({ card, set, onClose, onDone }: BodyProps) {
  const opening = useRef({ card, set });
  const openedCard = opening.current.card;
  const openedSet = opening.current.set;
  const name = openedCard.exercise?.name ?? sessionCopy.card.unknownExercise;
  const loadType: LoadType = openedCard.exercise?.loadType ?? 'external';
  const bodyweight = loadType === 'bodyweight';
  // The set number is its position on the card, the same number the rows show.
  const number =
    openedSet === undefined
      ? 1
      : Math.max(
          openedCard.sets.findIndex((entry) => entry.id === openedSet.id),
          0,
        ) + 1;

  // Where the wheels open: the stored values, never rounded to the wheel grid on their own.
  const [start] = useState<{ indexes: Indexes; kind: SetKind }>(() => ({
    indexes: {
      kg: kgIndex(openedSet?.weightCentikg ?? 0),
      reps: repsIndex(openedSet?.reps ?? 1),
      rir: rirIndex(openedSet?.rirHalves ?? 0),
    },
    kind: openedSet?.kind ?? 'normal',
  }));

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
    if (writing.current || openedSet === undefined) return;
    writing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const read = await readWheels();
      if (read === null) {
        setFailed(true);
        return;
      }
      // Only what the user moved: a wheel left alone keeps the stored value, even one that is off
      // the wheel grid.
      const patch: SetPatch = {};
      if (read.kg !== start.indexes.kg) patch.weightCentikg = read.kg * KG_STEP_CENTI;
      if (read.reps !== start.indexes.reps) patch.reps = read.reps + 1;
      if (read.rir !== start.indexes.rir) patch.rirHalves = read.rir;
      if (kind !== openedSet.kind) patch.kind = kind;
      if (Object.keys(patch).length === 0) {
        onClose();
        return;
      }
      const outcome = await updateSet(db, openedSet.id, patch);
      if (outcome.kind === 'updated') {
        void requestBackup('history-edit');
        onDone(historyCopy.detail.announce.updated(number), false);
        onClose();
      } else if (
        outcome.kind === 'unchanged' ||
        outcome.kind === 'not_found' ||
        outcome.kind === 'session_active'
      ) {
        // Nothing to write, or the set or session changed under the sheet: the live screen shows it.
        onClose();
      } else {
        setFailed(true);
      }
    } finally {
      writing.current = false;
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
      overflow="visible"
    >
      <Drawer.Title asChild>
        <Heading
          as="h2"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          overflowWrap="anywhere"
        >
          {loggingCopy.sheet.title(name, number)}
        </Heading>
      </Drawer.Title>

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
          <SegmentGroup.Item key={value} value={value} flex="1" h="12" cursor="pointer">
            <SegmentGroup.ItemText fontSize="16px">
              {loggingCopy.kinds[value]}
            </SegmentGroup.ItemText>
            <SegmentGroup.ItemHiddenInput />
          </SegmentGroup.Item>
        ))}
      </SegmentGroup.Root>

      <Stack gap="1">
        <Flex columnGap="4" rowGap="1" wrap="wrap">
          <Text fontSize="13px" color="fg.muted">
            {loggingCopy.hintSwipe}
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {loggingCopy.hintRir}
          </Text>
        </Flex>
        {failed ? (
          <Text fontSize="13px" color="danger.fg" role="alert">
            {loggingCopy.failed}
          </Text>
        ) : null}
      </Stack>

      <Flex gap="2">
        <Drawer.CloseTrigger asChild position="static">
          <Button variant="outline" h="14" px="6" flexShrink="0" whiteSpace="nowrap">
            {historyCopy.editSet.close}
          </Button>
        </Drawer.CloseTrigger>
        <Button
          colorPalette="accent"
          h="14"
          flex="1"
          minW="0"
          whiteSpace="nowrap"
          disabled={busy}
          aria-busy={busy}
          onClick={() => void onSave()}
        >
          <chakra.span opacity={moving ? 0.6 : 1}>{historyCopy.editSet.save}</chakra.span>
        </Button>
      </Flex>
    </Drawer.Body>
  );
}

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
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { logSet } from '../../app/commands/logSet';
import { lastTimeSets } from '../../db/prefillRepo';
import { db, type LoadType, type SetEntry, type SetKind } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { newId } from '../../domain/ids';
import { type Prefill, prefillSet } from '../../domain/session/prefill';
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
import { hapticLogged } from '../../platform/haptics';
import { SheetBody, SheetFooter } from '../components/SheetLayout';
import { Wheel, type WheelHandle } from '../components/Wheel';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';
import { useBackClose } from '../hooks/useBackClose';

// Stable (module-level) formatters: the wheel memoises its items on them.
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

// Placeholder height (label row plus the wheel rows) while the prefill is read; matches the wheel.
function wheelAreaHeight(): number {
  return 24 + (typeof window !== 'undefined' && window.innerHeight < 700 ? 3 : 5) * 56;
}

/** The prefill-source line: where the wheel values came from, as recorded, and nothing else. */
function sourceLine(prefill: Prefill, loadType: LoadType): string {
  const { source } = prefill;
  const bodyweight = loadType === 'bodyweight';
  switch (source.kind) {
    case 'last-time':
      return bodyweight
        ? loggingCopy.sheet.prefillLastTimeLoad(
            source.setNumber,
            formatLoad(loadType, source.set.weightCentikg),
            source.set.reps,
            formatRir(source.set.rirHalves),
          )
        : loggingCopy.sheet.prefillLastTime(
            source.setNumber,
            formatKg(source.set.weightCentikg),
            source.set.reps,
            formatRir(source.set.rirHalves),
          );
    case 'previous':
      return bodyweight
        ? loggingCopy.sheet.prefillPreviousLoad(
            formatLoad(loadType, source.set.weightCentikg),
            source.set.reps,
            formatRir(source.set.rirHalves),
          )
        : loggingCopy.sheet.prefillPrevious(
            formatKg(source.set.weightCentikg),
            source.set.reps,
            formatRir(source.set.rirHalves),
          );
    default:
      return loggingCopy.sheet.prefillDefault;
  }
}

export interface LogSetSheetProps {
  open: boolean;
  onClose: () => void;
  card: SessionCard;
  /** Called after the set is written, before the sheet closes. */
  onLogged: (set: SetEntry) => void;
  /** Where focus goes when the sheet closes (the Log set button). */
  returnFocusTo?: () => HTMLElement | null;
}

/**
 * The Log-a-set sheet: three wheels, a set type, and a Log button that waits for every wheel to
 * come to rest before it writes. Cancel, Android Back, Escape and a backdrop tap close it without
 * writing. The sheet has no drag handle and cannot be swiped away.
 */
export function LogSetSheet({ open, onClose, card, onLogged, returnFocusTo }: LogSetSheetProps) {
  useBackClose(open, onClose);
  // Each open gets its own body (its own set id, prefill and wheel positions). Without the key, an
  // open that lands during the previous exit animation reuses the old body, whose set id is
  // already written, so Log would answer `duplicate` and close without logging.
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
      finalFocusEl={returnFocusTo}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content bg="bg.panel" h="auto" borderTopRadius="24px">
            <LogSetBody key={openCount} card={card} onClose={onClose} onLogged={onLogged} />
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

interface BodyProps {
  card: SessionCard;
  onClose: () => void;
  onLogged: (set: SetEntry) => void;
}

/**
 * Mounted once per open, so the set id is fresh each time. The wheels mount after the prefill has
 * been read, so each is positioned once and never jumps.
 */
function LogSetBody({ card, onClose, onLogged }: BodyProps) {
  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  // The card as it was when the sheet opened: the set number, the prefill and the set type are
  // decided once, not on every live update (the card re-renders as soon as the set is written).
  const opening = useRef(card);
  const setIndex = nextSetIndex(opening.current.sets);
  // Minted when the sheet opens: a double tap or a retry returns `duplicate` and never writes twice.
  const [setId] = useState(newId);
  const [prefill, setPrefill] = useState<Prefill | null>(null);

  useEffect(() => {
    let cancelled = false;
    const opened = opening.current;
    async function load() {
      let lastTime: SetEntry[] = [];
      try {
        lastTime = await lastTimeSets(
          db,
          opened.sessionExercise.exerciseId,
          opened.sessionExercise.sessionId,
        );
      } catch {
        // No history is readable: the wheels open on the previous set or the default.
      }
      if (!cancelled) {
        setPrefill(
          prefillSet({
            lastTimeSets: lastTime,
            sessionSets: opened.sets,
            setIndex: nextSetIndex(opened.sets),
            exercise: opened.exercise,
          }),
        );
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <Stack gap="1">
      <Drawer.Title asChild>
        <Heading
          as="h2"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          overflowWrap="anywhere"
        >
          {loggingCopy.sheet.title(name, setIndex + 1)}
        </Heading>
      </Drawer.Title>
      <Text fontSize="13px" color="fg.muted" minH="16px">
        {prefill ? sourceLine(prefill, loadType) : null}
      </Text>
    </Stack>
  );

  return prefill ? (
    <LogSetForm
      header={header}
      card={card}
      prefill={prefill}
      setId={setId}
      initialKind={stickyKind(opening.current.sets)}
      onClose={onClose}
      onLogged={onLogged}
    />
  ) : (
    <SheetBody>
      {header}
      <Box h={`${wheelAreaHeight()}px`} aria-hidden="true" />
    </SheetBody>
  );
}

interface FormProps extends BodyProps {
  /** The sheet title and the prefill line; they scroll with the wheels. */
  header: ReactNode;
  prefill: Prefill;
  setId: string;
  initialKind: SetKind;
}

/** The wheels, the set type, the hints and the Log button. */
function LogSetForm({ header, card, prefill, setId, initialKind, onClose, onLogged }: FormProps) {
  const bodyweight = card.exercise?.loadType === 'bodyweight';
  const kgRef = useRef<WheelHandle>(null);
  const repsRef = useRef<WheelHandle>(null);
  const rirRef = useRef<WheelHandle>(null);
  const [initial] = useState<Indexes>(() => ({
    kg: kgIndex(prefill.weightCentikg),
    reps: repsIndex(prefill.reps),
    rir: rirIndex(prefill.rirHalves),
  }));
  const [indexes, setIndexes] = useState<Indexes>(initial);
  const [kind, setKind] = useState<SetKind>(initialKind);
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
  const onKgIndex = useCallback((kg: number) => setIndexes((p) => ({ ...p, kg })), []);
  const onRepsIndex = useCallback((reps: number) => setIndexes((p) => ({ ...p, reps })), []);
  const onRirIndex = useCallback((rir: number) => setIndexes((p) => ({ ...p, rir })), []);

  async function onLog() {
    if (writing.current) return;
    writing.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const handles = [kgRef.current, repsRef.current, rirRef.current].filter(
        (handle): handle is WheelHandle => handle !== null,
      );
      if (handles.length !== 3) {
        setFailed(true);
        return;
      }
      // Wait until every wheel has stopped, then read all three: no wheel is read while another is
      // still coming to rest. Repeat if a wheel was touched again while waiting.
      for (let round = 0; round < 3; round += 1) {
        await Promise.all(handles.map((handle) => handle.readSettled()));
        if (!handles.some((handle) => handle.isMoving())) break;
      }
      const [kg = 0, reps = 0, rir = 0] = await Promise.all(
        handles.map((handle) => handle.readSettled()),
      );
      const outcome = await logSet(db, {
        id: setId,
        sessionId: card.sessionExercise.sessionId,
        sessionExerciseId: card.sessionExercise.id,
        weightCentikg: kg * KG_STEP_CENTI,
        reps: reps + 1,
        rirHalves: rir,
        kind,
      });
      if (outcome.kind === 'logged') {
        hapticLogged();
        onLogged(outcome.set);
        onClose();
      } else if (outcome.kind === 'duplicate') {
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
    <>
      <SheetBody>
        {header}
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
              initialIndex={initial.kg}
              format={kgFormat}
              valueText={bodyweight ? addedKgValueText : kgValueText}
              numeric={kgNumeric}
              onIndexChange={onKgIndex}
              onMovingChange={onKgMoving}
            />
            <Wheel
              ref={repsRef}
              label={loggingCopy.columns.reps}
              ariaName={loggingCopy.wheelNames.reps}
              count={REPS_ITEMS}
              initialIndex={initial.reps}
              format={repsFormat}
              valueText={repsValueText}
              numeric={repsNumeric}
              onIndexChange={onRepsIndex}
              onMovingChange={onRepsMoving}
            />
            <Wheel
              ref={rirRef}
              label={loggingCopy.columns.rir}
              ariaName={loggingCopy.wheelNames.rir}
              count={RIR_ITEMS}
              initialIndex={initial.rir}
              format={rirFormat}
              valueText={rirValueText}
              numeric={rirNumeric}
              onIndexChange={onRirIndex}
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

        <Flex gap="2">
          <Drawer.CloseTrigger asChild position="static">
            <Button variant="outline" h="auto" minH="14" px="6" flexShrink="0">
              {loggingCopy.cancel}
            </Button>
          </Drawer.CloseTrigger>
          <Button
            colorPalette="accent"
            // The label follows the wheels, so this row never wraps (the wheels would move under the
            // finger): a label too long for one line takes two inside the same 56px button.
            h="auto"
            minH="14"
            flex="1"
            minW="0"
            px="3"
            whiteSpace="normal"
            lineHeight="1.25"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void onLog()}
          >
            <chakra.span opacity={moving ? 0.6 : 1}>
              {loggingCopy.log(
                bodyweight
                  ? formatLoad('bodyweight', indexes.kg * KG_STEP_CENTI)
                  : kgFormat(indexes.kg),
                indexes.reps + 1,
                rirFormat(indexes.rir),
              )}
            </chakra.span>
          </Button>
        </Flex>
      </SheetFooter>
    </>
  );
}

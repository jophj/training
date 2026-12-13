import { Box, Button, Grid, Heading, Stack } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import {
  formatKg,
  formatRir,
  KG_ITEMS,
  KG_STEP_CENTI,
  kgIndex,
  REPS_ITEMS,
  RIR_ITEMS,
} from '../../domain/units';
import { Wheel, type WheelHandle } from '../components/Wheel';
import { loggingCopy } from '../copy/logging';

// Test-only page (compiled in only when E2E_HARNESS=1): three wheels and a Log button that reads
// them the way the Log sheet does. It writes nothing to the database.

const INITIAL = { kg: kgIndex(8000), reps: 7, rir: 4 } as const; // 80 kg, 8 reps, RIR 2

const kgFormat = (index: number) => formatKg(index * KG_STEP_CENTI);
const repsFormat = (index: number) => String(index + 1);
const rirFormat = (index: number) => formatRir(index);
const kgValueText = (index: number) => loggingCopy.valueText.kg(kgFormat(index));
const repsValueText = (index: number) => loggingCopy.valueText.reps(index + 1);
const rirValueText = (index: number) => loggingCopy.valueText.rir(rirFormat(index));
const kgNumeric = (index: number) => (index * KG_STEP_CENTI) / 100;
const repsNumeric = (index: number) => index + 1;
const rirNumeric = (index: number) => index / 2;

type Row = { id: number; kg: number; reps: number; rir: number };

export function WheelHarness() {
  const kgRef = useRef<WheelHandle>(null);
  const repsRef = useRef<WheelHandle>(null);
  const rirRef = useRef<WheelHandle>(null);
  const nextId = useRef(1);
  const [indexes, setIndexes] = useState<{ kg: number; reps: number; rir: number }>(INITIAL);
  const [rows, setRows] = useState<Row[]>([]);

  async function log() {
    const handles = [kgRef.current, repsRef.current, rirRef.current].filter(
      (handle): handle is WheelHandle => handle !== null,
    );
    if (handles.length !== 3) {
      return;
    }
    // Wait until every wheel has stopped, then read all three: no wheel is read while another is
    // still coming to rest. Repeat if a wheel was touched again while waiting.
    for (let round = 0; round < 3; round += 1) {
      await Promise.all(handles.map((handle) => handle.readSettled()));
      if (!handles.some((handle) => handle.isMoving())) {
        break;
      }
    }
    const [kg = 0, reps = 0, rir = 0] = await Promise.all(
      handles.map((handle) => handle.readSettled()),
    );
    setRows((previous) => [...previous, { id: nextId.current++, kg, reps, rir }]);
  }

  return (
    <Stack as="main" p="4" gap="4" maxW="390px" mx="auto">
      <Heading as="h1" fontSize="20px">
        {loggingCopy.sheet.title('Wheel', 1)}
      </Heading>
      <Box position="relative">
        <Box
          position="absolute"
          left="0"
          right="0"
          top="calc(24px + 112px)"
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
            label={loggingCopy.columns.kg}
            ariaName={loggingCopy.wheelNames.kg}
            count={KG_ITEMS}
            allowMomentum
            initialIndex={INITIAL.kg}
            format={kgFormat}
            valueText={kgValueText}
            numeric={kgNumeric}
            onIndexChange={(kg) => setIndexes((previous) => ({ ...previous, kg }))}
          />
          <Wheel
            ref={repsRef}
            label={loggingCopy.columns.reps}
            ariaName={loggingCopy.wheelNames.reps}
            count={REPS_ITEMS}
            initialIndex={INITIAL.reps}
            format={repsFormat}
            valueText={repsValueText}
            numeric={repsNumeric}
            onIndexChange={(reps) => setIndexes((previous) => ({ ...previous, reps }))}
          />
          <Wheel
            ref={rirRef}
            label={loggingCopy.columns.rir}
            ariaName={loggingCopy.wheelNames.rir}
            count={RIR_ITEMS}
            initialIndex={INITIAL.rir}
            format={rirFormat}
            valueText={rirValueText}
            numeric={rirNumeric}
            onIndexChange={(rir) => setIndexes((previous) => ({ ...previous, rir }))}
          />
        </Grid>
      </Box>
      <Button colorPalette="accent" h="56px" w="full" onClick={() => void log()}>
        {loggingCopy.log(kgFormat(indexes.kg), indexes.reps + 1, rirFormat(indexes.rir))}
      </Button>
      <Stack as="ul" listStyleType="none" gap="1" p="0" m="0">
        {rows.map((row) => (
          <Box
            as="li"
            key={row.id}
            data-testid="wheel-harness-row"
            data-kg-index={row.kg}
            data-reps-index={row.reps}
            data-rir-index={row.rir}
          >
            {loggingCopy.log(kgFormat(row.kg), row.reps + 1, rirFormat(row.rir))}
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}

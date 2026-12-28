import { Box, chakra, Grid, Text, VisuallyHidden } from '@chakra-ui/react';
import { useId } from 'react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { GridRow } from '../../domain/session/gridRows';
import { formatRir } from '../../domain/units';
import { CheckIcon, NextSetIcon } from '../components/icons';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';

/**
 * The one column template of the set grid: SET, LAST, KG, REPS, RIR, then the 24px tail. Header and
 * rows share it, so every column change is a change to this constant only. The minimums hold
 * '100.25', 'REPS' and '2.5' on one line, so on a narrow card SET and LAST give way first.
 */
export const SET_ROW_COLUMNS =
  'minmax(20px,28px) minmax(56px,80px) minmax(52px,1.3fr) minmax(40px,1fr) minmax(28px,1fr) 24px';

/** 8px from a 360px viewport up, down to 4px at 320px. */
const SET_ROW_GAP = 'clamp(4px, calc(10vw - 28px), 8px)';

const DASH = '—';

/** Column labels above the set rows. */
export function SetGridHeader() {
  return (
    <Grid
      templateColumns={SET_ROW_COLUMNS}
      columnGap={SET_ROW_GAP}
      alignItems="center"
      aria-hidden="true"
    >
      {[
        sessionCopy.card.columns.set,
        sessionCopy.card.columns.last,
        sessionCopy.card.columns.kg,
        sessionCopy.card.columns.reps,
        sessionCopy.card.columns.rir,
      ].map((text) => (
        <Text
          key={text}
          fontSize="13px"
          letterSpacing="0.08em"
          color="fg.muted"
          whiteSpace="nowrap"
        >
          {text}
        </Text>
      ))}
      <Box w="24px" />
    </Grid>
  );
}

/**
 * A load that may be too wide for its cell breaks after 'BW', before the '+', and is never
 * truncated: 'BW', a word-break opportunity, then '+12.5'.
 */
function BreakableLoad({ text }: { text: string }) {
  const plus = text.indexOf('+');
  if (plus <= 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, plus)}
      <wbr />
      {text.slice(plus)}
    </>
  );
}

/** The LAST cell: last time's set with the same number on two lines, or empty. */
function LastCell({
  last,
  loadType,
  emphasized,
  id,
}: {
  last: SetEntry | null;
  loadType: LoadType;
  emphasized: boolean;
  /** Lands on the hidden text, so a button around the row can name it with aria-describedby. */
  id?: string;
}) {
  if (last === null) return <Box />;
  const load = formatLoad(loadType, last.weightCentikg);
  const rir = formatRir(last.rirHalves);
  const spoken = loadType === 'bodyweight' ? load : `${load} kg`;
  const prefix = last.kind === 'normal' ? '' : sessionCopy.card.lastPrefix[last.kind];
  return (
    <Box
      fontFamily="body"
      fontSize="13px"
      fontWeight={emphasized ? '600' : '400'}
      lineHeight="1.5"
      color={emphasized ? 'fg' : 'fg.muted'}
    >
      <Text aria-hidden="true">
        <BreakableLoad text={sessionCopy.card.lastLoadReps(load, last.reps)} />
      </Text>
      <Text aria-hidden="true">{`${prefix}${sessionCopy.card.lastRir(rir)}`}</Text>
      <VisuallyHidden id={id}>
        {sessionCopy.card.lastA11y(spoken, last.reps, rir, last.kind)}
      </VisuallyHidden>
    </Box>
  );
}

/** The SET cell: the number, with a W / D marker under it for this session's warm-up or drop set. */
function SetCell({ row }: { row: GridRow }) {
  const set = row.current;
  const kind = set !== null && set.kind !== 'normal' ? set.kind : null;
  return (
    <Box fontFamily="body">
      <Text
        fontSize="16px"
        fontWeight={row.state === 'next' ? '600' : '400'}
        color={row.state === 'next' ? 'fg' : 'fg.muted'}
        aria-hidden={set === null ? 'true' : undefined}
      >
        {row.n}
      </Text>
      {set === null ? <VisuallyHidden>{sessionCopy.card.pendingRow(row.n)}</VisuallyHidden> : null}
      {kind !== null ? (
        <>
          <Text fontSize="13px" fontWeight="600" color="fg.muted" aria-hidden="true">
            {sessionCopy.card.markers[kind]}
          </Text>
          <VisuallyHidden>{sessionCopy.card.tags[kind]}</VisuallyHidden>
        </>
      ) : null}
    </Box>
  );
}

/**
 * One row of the set grid: logged (this session's set), pending (still to do from last time) or
 * next (the first pending row). A logged row is a 48px button that opens the Edit-set sheet for its
 * set; its name carries the whole set and its description last time's set. Pending and next rows
 * are not interactive.
 */
export function SetRow({
  row,
  loadType,
  onEdit,
}: {
  row: GridRow;
  loadType: LoadType;
  onEdit: (set: SetEntry) => void;
}) {
  const set = row.current;
  const lastId = useId();

  if (set !== null) {
    return (
      <Box as="li">
        <chakra.button
          type="button"
          data-set-id={set.id}
          onClick={() => onEdit(set)}
          aria-label={historyCopy.detail.setRowLabel(
            row.n,
            formatLoad(loadType, set.weightCentikg),
            set.reps,
            formatRir(set.rirHalves),
            set.kind,
          )}
          aria-describedby={row.last !== null ? lastId : undefined}
          display="grid"
          gridTemplateColumns={SET_ROW_COLUMNS}
          columnGap={SET_ROW_GAP}
          alignItems="center"
          w="full"
          minH="48px"
          fontFamily="heading"
          fontSize="16px"
          fontWeight="semibold"
          borderRadius="md"
          textAlign="left"
          cursor="pointer"
          touchAction="manipulation"
          _active={{ bg: 'bg.muted' }}
          _focusVisible={{
            outline: '2px solid',
            outlineColor: 'accent.solid',
            outlineOffset: '-2px',
          }}
        >
          <SetCell row={row} />
          <LastCell last={row.last} loadType={loadType} emphasized={false} id={lastId} />
          <Text>
            <BreakableLoad text={formatLoad(loadType, set.weightCentikg)} />
          </Text>
          <Text>{set.reps}</Text>
          <Text>{formatRir(set.rirHalves)}</Text>
          <CheckIcon color="accent.fg" label={sessionCopy.card.logged} />
        </chakra.button>
      </Box>
    );
  }

  return (
    <Grid
      as="li"
      templateColumns={SET_ROW_COLUMNS}
      columnGap={SET_ROW_GAP}
      alignItems="center"
      minH="48px"
      fontFamily="heading"
      fontSize="16px"
      fontWeight="semibold"
    >
      <SetCell row={row} />
      <LastCell last={row.last} loadType={loadType} emphasized={row.state === 'next'} />
      <Text color="fg.subtle" aria-hidden="true">
        {DASH}
      </Text>
      <Text color="fg.subtle" aria-hidden="true">
        {DASH}
      </Text>
      <Text color="fg.subtle" aria-hidden="true">
        {DASH}
      </Text>
      {row.state === 'next' ? <NextSetIcon color="fg" label={sessionCopy.card.nextSet} /> : <Box />}
    </Grid>
  );
}

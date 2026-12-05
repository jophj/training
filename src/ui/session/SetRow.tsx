import { Box, Grid, Text, VisuallyHidden } from '@chakra-ui/react';
import type { LoadType, SetEntry } from '../../db/schema';
import type { GridRow } from '../../domain/session/gridRows';
import { formatRir } from '../../domain/units';
import { CheckIcon, NextSetIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { formatLoad } from '../copy/volume';

/**
 * The one column template of the set grid: SET, LAST, KG, REPS, RIR, then the 24px tail. Header and
 * rows share it, so every column change is a change to this constant only.
 */
export const SET_ROW_COLUMNS = '28px 80px minmax(0,1.3fr) minmax(44px,1fr) minmax(36px,1fr) 24px';

const DASH = '—';

/** Column labels above the set rows. */
export function SetGridHeader() {
  return (
    <Grid templateColumns={SET_ROW_COLUMNS} columnGap="2" alignItems="center" aria-hidden="true">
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
}: {
  last: SetEntry | null;
  loadType: LoadType;
  emphasized: boolean;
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
      <VisuallyHidden>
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
 * next (the first pending row). Not interactive: a logged set is corrected in History.
 */
export function SetRow({ row, loadType }: { row: GridRow; loadType: LoadType }) {
  const set = row.current;
  return (
    <Grid
      as="li"
      templateColumns={SET_ROW_COLUMNS}
      columnGap="2"
      alignItems="center"
      minH="40px"
      fontFamily="heading"
      fontSize="16px"
      fontWeight="semibold"
    >
      <SetCell row={row} />
      <LastCell last={row.last} loadType={loadType} emphasized={row.state === 'next'} />
      {set === null ? (
        <>
          <Text color="fg.subtle" aria-hidden="true">
            {DASH}
          </Text>
          <Text color="fg.subtle" aria-hidden="true">
            {DASH}
          </Text>
          <Text color="fg.subtle" aria-hidden="true">
            {DASH}
          </Text>
          {row.state === 'next' ? (
            <NextSetIcon color="fg" label={sessionCopy.card.nextSet} />
          ) : (
            <Box />
          )}
        </>
      ) : (
        <>
          <Text>
            <BreakableLoad text={formatLoad(loadType, set.weightCentikg)} />
          </Text>
          <Text>{set.reps}</Text>
          <Text>{formatRir(set.rirHalves)}</Text>
          <CheckIcon color="accent.fg" label={sessionCopy.card.logged} />
        </>
      )}
    </Grid>
  );
}

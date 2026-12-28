import {
  Box,
  Button,
  chakra,
  Flex,
  Heading,
  IconButton,
  Menu,
  Portal,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { setLoadType } from '../../app/commands/setLoadType';
import { appRestService } from '../../app/rest/restService';
import type { LoadType, SetEntry } from '../../db/schema';
import { db } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { buildGridRows } from '../../domain/session/gridRows';
import { nextSetIndex } from '../../domain/session/sets';
import type { LastTimeSummary } from '../../domain/stats/exerciseComparison';
import { formatKg, formatRir } from '../../domain/units';
import { CheckIcon, MoreIcon, SwapIcon } from '../components/icons';
import { loggingCopy } from '../copy/logging';
import { sessionCopy } from '../copy/session';
import { formatLoad, volumeCopy } from '../copy/volume';
import { EditSetSheet } from '../history/EditSetSheet';
import { useBackClose } from '../hooks/useBackClose';
import { useExerciseComparison } from '../hooks/useExerciseComparison';
import { insetBottom } from '../theme/insets';
import { ExerciseComparison } from './ExerciseComparison';
import { LogSetSheet } from './LogSetSheet';
import { SetGridHeader, SetRow } from './SetRow';

export interface ExerciseCardProps {
  card: SessionCard;
  expanded: boolean;
  onExpand: () => void;
  /** Swap the exercise; given only to cards the caller may swap, and rendered only with zero sets. */
  onSwap?: () => void;
  onRemove: () => void;
}

/** The exercise's name, or a neutral placeholder when its row is missing. */
function cardName(card: SessionCard): string {
  return card.exercise?.name ?? sessionCopy.card.unknownExercise;
}

/** The collapsed card's one-line account of last time's sets. */
function summaryText(summary: LastTimeSummary, loadType: LoadType): string {
  const copy = volumeCopy.card;
  if (summary.kind === 'warmup-only') return copy.summaryWarmupOnly;
  const load =
    loadType === 'bodyweight'
      ? formatLoad(loadType, summary.weightCentikg)
      : `${formatKg(summary.weightCentikg)} kg`;
  const rir = formatRir(summary.rirHalves);
  return summary.kind === 'uniform'
    ? copy.summaryUniform(summary.count, summary.reps, load, rir)
    : copy.summaryMixed(summary.count, load, summary.reps, rir);
}

/**
 * One exercise in the live session. Expanded: the name, the set grid and the sticky Log set button
 * that opens the Log sheet. Collapsed: the whole card is one button showing the name and set count.
 */
export function ExerciseCard({ card, expanded, onExpand, onSwap, onRemove }: ExerciseCardProps) {
  const name = cardName(card);
  const [logOpenedAt, setLogOpenedAt] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // The set being edited stays after the sheet closes, so its text does not vanish mid-exit.
  const [editSet, setEditSet] = useState<SetEntry | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [loadTypeError, setLoadTypeError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const logButton = useRef<HTMLButtonElement>(null);
  const comparison = useExerciseComparison(card);
  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  // Last time's sets pair with this session's by set number; empty while the comparison loads.
  const lastSets =
    comparison !== 'loading' && comparison.kind === 'ready' ? (comparison.last?.sets ?? []) : [];
  const rows = buildGridRows(card.sets, lastSets);

  useBackClose(menuOpen, () => setMenuOpen(false));

  /** Marks the exercise as bodyweight or external; every figure follows through live queries. */
  async function toggleBodyweight(bodyweight: boolean) {
    const exerciseId = card.exercise?.id;
    if (exerciseId === undefined) return;
    const outcome = await setLoadType(db, exerciseId, bodyweight ? 'bodyweight' : 'external');
    if (outcome === 'updated') {
      setLoadTypeError(null);
      void requestBackup('history-edit');
      setAnnouncement(sessionCopy.card.loadTypeAnnounce(name, bodyweight));
    } else {
      // 'failed' and 'not_found' both leave the exercise as it was: say so, never close silently.
      setLoadTypeError(sessionCopy.card.loadTypeFailed);
    }
  }

  if (!expanded) {
    const ready = comparison !== 'loading' && comparison.kind === 'ready' ? comparison : null;
    const summary = ready?.last?.summary ?? null;
    // Warm-ups-only last time has no working count to compare with: the plain count stays.
    const lastWorking = ready?.last?.figures.workingCount ?? 0;
    return (
      <chakra.button
        type="button"
        aria-expanded="false"
        onClick={onExpand}
        display="flex"
        alignItems="center"
        justifyContent="space-between"
        gap="3"
        w="full"
        minH="16"
        p="4"
        bg="bg.panel"
        borderRadius="2xl"
        textAlign="left"
        cursor="pointer"
        touchAction="manipulation"
      >
        <Stack gap="1" minW="0" flex="1">
          <Text fontSize="16px" fontWeight="semibold" lineClamp="1">
            {name}
          </Text>
          {ready !== null && summary !== null ? (
            <Text fontSize="13px" color="fg.muted" lineClamp="1">
              {summaryText(summary, ready.loadType)}
            </Text>
          ) : null}
        </Stack>
        {ready !== null && lastWorking > 0 ? (
          <Text
            fontSize="13px"
            color="fg.muted"
            flexShrink="0"
            aria-label={volumeCopy.card.doneOfLastLabel(ready.current.workingCount, lastWorking)}
          >
            {volumeCopy.card.doneOfLast(ready.current.workingCount, lastWorking)}
          </Text>
        ) : (
          <Text fontSize="13px" color="fg.muted" flexShrink="0">
            {sessionCopy.card.collapsedMeta(card.sets.length)}
          </Text>
        )}
      </chakra.button>
    );
  }

  return (
    <Stack
      gap="4"
      p="4"
      bg="bg.panel"
      borderRadius="2xl"
      borderWidth="1px"
      borderColor="accent.border"
    >
      <Flex align="center" gap="2">
        <Heading
          as="h2"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          lineHeight="1.2"
          lineClamp="2"
          flex="1"
          minW="0"
        >
          {name}
        </Heading>
        {onSwap && card.sets.length === 0 ? (
          <IconButton
            variant="ghost"
            boxSize="12"
            my="-3"
            borderRadius="full"
            flexShrink="0"
            aria-label={sessionCopy.card.swap}
            onClick={onSwap}
          >
            <SwapIcon />
          </IconButton>
        ) : null}
        <Menu.Root
          open={menuOpen}
          onOpenChange={(details) => setMenuOpen(details.open)}
          positioning={{ placement: 'bottom-end' }}
        >
          <Menu.Trigger asChild>
            <IconButton
              type="button"
              variant="ghost"
              boxSize="12"
              my="-3"
              me="-3"
              borderRadius="full"
              flexShrink="0"
              color="fg.muted"
              aria-label={sessionCopy.card.menu}
            >
              <MoreIcon />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                {card.exercise ? (
                  <>
                    <Menu.CheckboxItem
                      value="bodyweight"
                      checked={card.exercise.loadType === 'bodyweight'}
                      onCheckedChange={(checked) => void toggleBodyweight(checked)}
                      minH="12"
                      // The check mark sits in the start padding.
                      ps="10"
                      pe="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      cursor="pointer"
                    >
                      <Menu.ItemIndicator color="fg">
                        <CheckIcon />
                      </Menu.ItemIndicator>
                      {sessionCopy.card.countAsBodyweight}
                    </Menu.CheckboxItem>
                    <Menu.Separator />
                  </>
                ) : null}
                <Menu.Item
                  value="remove"
                  minH="12"
                  px="4"
                  fontSize="16px"
                  fontWeight="semibold"
                  color="danger.fg"
                  cursor="pointer"
                  onSelect={() => {
                    setMenuOpen(false);
                    onRemove();
                  }}
                >
                  {sessionCopy.card.remove}
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Flex>
      {comparison !== 'loading' && comparison.kind === 'ready' ? (
        <ExerciseComparison data={comparison} />
      ) : null}
      {rows.length === 0 ? (
        <Box>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.card.empty}
          </Text>
        </Box>
      ) : (
        <Stack gap="1">
          <SetGridHeader />
          <Stack as="ul" listStyleType="none" gap="0" p="0" m="0">
            {rows.map((row) => (
              <SetRow
                key={row.current?.id ?? `pending-${row.n}`}
                row={row}
                loadType={loadType}
                onEdit={(entry) => {
                  setEditSet(entry);
                  setEditOpen(true);
                }}
              />
            ))}
          </Stack>
        </Stack>
      )}
      <Button
        ref={logButton}
        colorPalette="accent"
        h="14"
        w="full"
        position="sticky"
        bottom={`var(--session-sticky-bottom, calc(${insetBottom} + 16px))`}
        onClick={() => setLogOpenedAt(Date.now())}
      >
        {sessionCopy.card.logSet(nextSetIndex(card.sets) + 1)}
      </Button>
      {loadTypeError !== null ? (
        <Text fontSize="13px" color="danger.fg" role="alert">
          {loadTypeError}
        </Text>
      ) : null}
      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      <LogSetSheet
        open={logOpenedAt !== null}
        onClose={() => setLogOpenedAt(null)}
        card={card}
        onLogged={(entry) => {
          if (logOpenedAt !== null) void appRestService.start(entry, logOpenedAt);
          setAnnouncement(
            loadType === 'bodyweight'
              ? loggingCopy.loggedLoad(
                  entry.index + 1,
                  formatLoad(loadType, entry.weightCentikg),
                  entry.reps,
                  formatRir(entry.rirHalves),
                )
              : loggingCopy.logged(
                  entry.index + 1,
                  formatKg(entry.weightCentikg),
                  entry.reps,
                  formatRir(entry.rirHalves),
                ),
          );
        }}
        returnFocusTo={() => logButton.current}
      />
      {editSet !== null ? (
        <EditSetSheet
          open={editOpen}
          mode="edit"
          scope="live"
          card={card}
          set={editSet}
          sessionSetCount={card.sets.length}
          onClose={() => setEditOpen(false)}
          onDone={(text) => setAnnouncement(text)}
        />
      ) : null}
    </Stack>
  );
}

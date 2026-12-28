import { Box, Button, Drawer, Flex, Heading, Portal, Stack, Switch, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db, type Template } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { type Change, offeredChanges } from '../../domain/templates/diff';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, sheetCloseAction, sheetPrimaryAction } from '../theme/actions';
import { insetBottom } from '../theme/insets';

export type OfferedChanges =
  | 'none'
  | { template: Template; changes: Change[]; names: Map<string, string> };

function exerciseIdsOf(change: Change): string[] {
  switch (change.kind) {
    case 'removed':
    case 'added':
      return [change.exerciseId];
    case 'swapped':
      return [change.from, change.to];
    case 'reordered':
      return [];
  }
}

/**
 * The changes the Finish sheet would offer for this session: its saved workout still exists, the
 * session has at least one set and at least one change is still offered. `'none'` otherwise (and
 * while loading, and on any read error), so Finish always falls back to the plain dialog.
 */
export function useOfferedChanges(view: SessionView): OfferedChanges {
  const { session } = view;
  const cards = view.cards.map((card) => ({
    id: card.sessionExercise.id,
    slotId: card.sessionExercise.slotId,
    exerciseId: card.sessionExercise.exerciseId,
    order: card.sessionExercise.order,
    hasSets: card.sets.length > 0,
  }));
  const signature = cards
    .map((card) => `${card.id}|${card.slotId}|${card.exerciseId}|${card.order}|${card.hasSets}`)
    .join(',');

  const result = useLiveQuery(
    async (): Promise<OfferedChanges> => {
      try {
        if (session.sourceTemplateId === null || session.baseSlots === null) return 'none';
        if (!cards.some((card) => card.hasSets)) return 'none';
        const template = await db.templates.get(session.sourceTemplateId);
        if (!template) return 'none';
        const changes = offeredChanges(template, session.baseSlots, cards);
        if (changes.length === 0) return 'none';
        const ids = [...new Set(changes.flatMap(exerciseIdsOf))];
        const rows = await db.exercises.bulkGet(ids);
        const names = new Map<string, string>();
        ids.forEach((id, index) => {
          names.set(id, rows[index]?.name ?? sessionCopy.card.unknownExercise);
        });
        return { template, changes, names };
      } catch {
        return 'none';
      }
    },
    // The querier closes over `cards`, which `signature` fully describes.
    [session.id, session.sourceTemplateId, session.baseSlots, signature],
  );
  return result ?? 'none';
}

function changeLabel(change: Change, names: ReadonlyMap<string, string>): string {
  const name = (id: string) => names.get(id) ?? sessionCopy.card.unknownExercise;
  switch (change.kind) {
    case 'removed':
      return sessionCopy.finishSheet.removed(name(change.exerciseId));
    case 'swapped':
      return sessionCopy.finishSheet.swapped(name(change.from), name(change.to));
    case 'added':
      return sessionCopy.finishSheet.added(name(change.exerciseId));
    case 'reordered':
      return sessionCopy.finishSheet.reordered;
  }
}

export interface FinishSheetProps {
  open: boolean;
  workoutName: string;
  changes: readonly Change[];
  names: ReadonlyMap<string, string>;
  /** The keys of the switches that are on. */
  accepted: ReadonlySet<string>;
  /**
   * How many of the switched-on changes will really be saved (a swap into an exercise that stays
   * in another slot is skipped). Defaults to the number of switches that are on.
   */
  appliedCount?: number;
  onToggle: (key: string, on: boolean) => void;
  /** The Phase 2 summary line, '{n sets} · {min} min, measured to the last set.' */
  summary: string;
  error: string | null;
  onConfirm: () => Promise<void> | void;
  /** Keep logging, Back and the backdrop: nothing is written. */
  onCancel: () => void;
}

/**
 * The Finish sheet for a session that started from a saved workout and changed: one switch per
 * change, all off. One tap on Finish session finishes and applies only the switched-on changes.
 * The body scrolls, the title and the footer stay put. Confirming is single-flight and Android
 * Back closes the sheet without writing.
 */
export function FinishSheet({
  open,
  workoutName,
  changes,
  names,
  accepted,
  appliedCount,
  onToggle,
  summary,
  error,
  onConfirm,
  onCancel,
}: FinishSheetProps) {
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render.
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useBackClose(open, onCancel);

  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const on = appliedCount ?? changes.filter((change) => accepted.has(change.key)).length;
  const countLine =
    on === 0
      ? sessionCopy.finishSheet.countNone(workoutName)
      : sessionCopy.finishSheet.countSome(on, changes.length, workoutName);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onCancel();
      }}
      placement="bottom"
      size="full"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop bg="blackAlpha.600" />
        <Drawer.Positioner>
          <Drawer.Content
            bg="bg.panel"
            h="auto"
            maxH="85dvh"
            display="flex"
            flexDirection="column"
            borderTopRadius="24px"
          >
            <Drawer.Header p="0" px="4" pt="5" flexShrink="0">
              <Stack gap="1" w="full">
                <Drawer.Title asChild>
                  <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
                    {sessionCopy.dialogs.finish.title}
                  </Heading>
                </Drawer.Title>
                <Text fontSize="16px" color="fg.muted" overflowWrap="anywhere">
                  {summary}
                </Text>
              </Stack>
            </Drawer.Header>

            <Drawer.Body p="0" px="4" pt="4" flex="1" minH="0" overflowY="auto">
              <Stack gap="2">
                <Text fontSize="16px" fontWeight="semibold" overflowWrap="anywhere">
                  {sessionCopy.finishSheet.updateHeading(workoutName)}
                </Text>
                <Text fontSize="13px" color="fg.muted" overflowWrap="anywhere">
                  {sessionCopy.finishSheet.helper(workoutName)}
                </Text>
                <Box>
                  {changes.map((change, index) => (
                    <Switch.Root
                      key={change.key}
                      checked={accepted.has(change.key)}
                      onCheckedChange={(details) => onToggle(change.key, details.checked)}
                      colorPalette="accent"
                      display="flex"
                      w="full"
                      minH="12"
                      py="2"
                      gap="4"
                      alignItems="flex-start"
                      justifyContent="space-between"
                      borderTopWidth={index === 0 ? '0' : '1px'}
                      borderColor="border"
                    >
                      <Switch.Label
                        flex="1"
                        minW="0"
                        fontSize="16px"
                        fontWeight="normal"
                        // The switch recipe sets line-height 1, which is too tight for a wrapped name.
                        lineHeight="1.5"
                        color="fg"
                        overflowWrap="anywhere"
                        whiteSpace="normal"
                      >
                        {changeLabel(change, names)}
                      </Switch.Label>
                      <Switch.HiddenInput />
                      <Switch.Control flexShrink="0">
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Root>
                  ))}
                </Box>
                <Text fontSize="13px" color="fg.muted" aria-live="polite" overflowWrap="anywhere">
                  {countLine}
                </Text>
              </Stack>
            </Drawer.Body>

            <Drawer.Footer
              p="0"
              px="4"
              pt="3"
              pb={`max(${insetBottom}, 24px)`}
              flexShrink="0"
              display="block"
            >
              {error ? (
                <Text role="alert" fontSize="14px" color="danger.fg" mb="3">
                  {error}
                </Text>
              ) : null}
              <Flex {...actionRow}>
                <Button
                  type="button"
                  variant="outline"
                  colorPalette="gray"
                  {...sheetCloseAction}
                  onClick={onCancel}
                >
                  {sessionCopy.dialogs.finish.keep}
                </Button>
                <Button
                  type="button"
                  colorPalette="accent"
                  {...sheetPrimaryAction}
                  disabled={busy}
                  onClick={() => void confirm()}
                >
                  {sessionCopy.dialogs.finish.confirm}
                </Button>
              </Flex>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

import { Box, Flex, Heading, IconButton, Menu, Portal, Stack, Text } from '@chakra-ui/react';
import { type ReactNode, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import {
  changeSessionExerciseExercise,
  deleteSessionExercise,
} from '../../app/commands/historyEdit';
import { db, type LoadType, type SetEntry } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { wholeKg } from '../../domain/stats/volume';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MoreIcon } from '../components/icons';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { formatVolumeKg } from '../copy/volume';
import { useBackClose } from '../hooks/useBackClose';
import { ExerciseSearchSheet } from '../session/ExerciseSearchSheet';
import { HistorySetGridHeader, HistorySetRow } from './HistorySetRow';

export interface HistoryExerciseCardProps {
  card: SessionCard;
  /** Working-set count and volume of this card. */
  figures: { workingSets: number; volumeCentikg: number };
  onEditSet: (card: SessionCard, set: SetEntry) => void;
  onAddSet: (card: SessionCard) => void;
  /** The exercise of every card of the session: the change sheet tags them 'In session'. */
  sessionExerciseIds: readonly string[];
  /** Every set of the session: when this card holds them all, deleting it deletes the session. */
  sessionSetCount: number;
  /** Visually hidden polite announcement for an edit of this card. */
  onAnnounce: (text: string) => void;
  /** The session was deleted along with this card. */
  onSessionDeleted: () => void;
  /** Menu content rendered before 'Add set': the first item of the card menu. */
  menuLeading?: ReactNode;
}

/**
 * One exercise of a past session. Every card shows its sets: nothing is expanded or collapsed.
 * Tapping a set row edits it; the card menu adds a set, changes the exercise (the sets move with
 * it, no confirmation: changing back undoes it) or deletes the card (confirmed when it has sets).
 */
export function HistoryExerciseCard({
  card,
  figures,
  onEditSet,
  onAddSet,
  sessionExerciseIds,
  sessionSetCount,
  onAnnounce,
  onSessionDeleted,
  menuLeading,
}: HistoryExerciseCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Failure text for deleting a card with no sets (no dialog is open to carry it).
  const [quickDeleteError, setQuickDeleteError] = useState<string | null>(null);
  // The refs close the gap between a tap and the next render (single-flight).
  const changing = useRef(false);
  const deleting = useRef(false);
  useBackClose(menuOpen, () => setMenuOpen(false));
  const name = card.exercise?.name ?? sessionCopy.card.unknownExercise;
  const cardId = card.sessionExercise.id;
  const wholeSession = card.sets.length > 0 && card.sets.length === sessionSetCount;
  const loadType: LoadType = card.exercise?.loadType ?? 'external';
  const volume = formatVolumeKg(wholeKg(figures.volumeCentikg));

  function closeChange() {
    setChangeOpen(false);
    setChangeError(null);
  }

  async function exerciseName(exerciseId: string): Promise<string> {
    try {
      return (await db.exercises.get(exerciseId))?.name ?? sessionCopy.card.unknownExercise;
    } catch {
      return sessionCopy.card.unknownExercise;
    }
  }

  async function onPick(exerciseId: string) {
    if (changing.current) return;
    changing.current = true;
    setChangeError(null);
    try {
      const outcome = await changeSessionExerciseExercise(db, cardId, exerciseId);
      if (outcome.kind === 'changed') {
        void requestBackup('history-edit');
        onAnnounce(historyCopy.change.announced(await exerciseName(exerciseId)));
        closeChange();
      } else if (outcome.kind === 'already_in_session') {
        setChangeError(historyCopy.change.refused(await exerciseName(exerciseId)));
      } else if (
        outcome.kind === 'unchanged' ||
        outcome.kind === 'not_found' ||
        outcome.kind === 'session_active'
      ) {
        // Nothing to change, or the card or session changed under the sheet: the screen shows it.
        closeChange();
      } else {
        setChangeError(historyCopy.change.failed);
      }
    } finally {
      changing.current = false;
    }
  }

  /** Deletes the card; `inDialog` says where a failure is shown. */
  async function runDelete(inDialog: boolean) {
    if (deleting.current) return;
    deleting.current = true;
    setDeleteError(null);
    setQuickDeleteError(null);
    try {
      const outcome = await deleteSessionExercise(db, cardId);
      if (outcome.kind === 'deleted') {
        void requestBackup('history-edit');
        setDeleteOpen(false);
        onAnnounce(historyCopy.detail.announce.exerciseDeleted(name));
      } else if (outcome.kind === 'session_deleted') {
        void requestBackup('history-edit');
        setDeleteOpen(false);
        onSessionDeleted();
      } else if (outcome.kind === 'not_found' || outcome.kind === 'session_active') {
        setDeleteOpen(false);
      } else if (inDialog) {
        setDeleteError(historyCopy.dialogs.deleteExercise.failed);
      } else {
        setQuickDeleteError(historyCopy.dialogs.deleteExercise.failed);
      }
    } finally {
      deleting.current = false;
    }
  }

  return (
    <Stack gap="2" p="4" bg="bg.panel" borderRadius="2xl">
      <Flex align="start" gap="2">
        <Heading
          as="h2"
          fontFamily="heading"
          fontSize="20px"
          fontWeight="semibold"
          lineHeight="1.2"
          lineClamp="2"
          flex="1"
          minW="0"
          pt="3"
        >
          {name}
        </Heading>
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
              borderRadius="full"
              flexShrink="0"
              color="fg.muted"
              aria-label={historyCopy.detail.cardMenu}
            >
              <MoreIcon />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                {menuLeading}
                <Menu.Item
                  value="add-set"
                  minH="12"
                  px="4"
                  fontSize="16px"
                  fontWeight="semibold"
                  cursor="pointer"
                  onSelect={() => {
                    setMenuOpen(false);
                    onAddSet(card);
                  }}
                >
                  {historyCopy.detail.addSet}
                </Menu.Item>
                <Menu.Item
                  value="change-exercise"
                  minH="12"
                  px="4"
                  fontSize="16px"
                  fontWeight="semibold"
                  cursor="pointer"
                  onSelect={() => {
                    setMenuOpen(false);
                    setChangeError(null);
                    setChangeOpen(true);
                  }}
                >
                  {historyCopy.menu.changeExercise}
                </Menu.Item>
                <Menu.Separator />
                <Menu.Item
                  value="delete-exercise"
                  minH="12"
                  px="4"
                  fontSize="16px"
                  fontWeight="semibold"
                  color="danger.fg"
                  cursor="pointer"
                  onSelect={() => {
                    setMenuOpen(false);
                    if (card.sets.length === 0) {
                      void runDelete(false);
                    } else {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }
                  }}
                >
                  {historyCopy.menu.deleteExercise}
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Flex>
      <Text fontSize="13px" color="fg.muted">
        {historyCopy.detail.cardMeta(figures.workingSets, volume)}
      </Text>
      {quickDeleteError === null ? null : (
        <Text fontSize="13px" color="danger.fg" role="alert">
          {quickDeleteError}
        </Text>
      )}
      {card.sets.length === 0 ? (
        <Box>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.card.empty}
          </Text>
        </Box>
      ) : (
        <Stack gap="1">
          <HistorySetGridHeader />
          <Stack as="ul" listStyleType="none" gap="0" p="0" m="0">
            {card.sets.map((entry, position) => (
              <li key={entry.id}>
                <HistorySetRow
                  set={entry}
                  number={position + 1}
                  loadType={loadType}
                  onOpen={(set) => onEditSet(card, set)}
                />
              </li>
            ))}
          </Stack>
        </Stack>
      )}
      <ExerciseSearchSheet
        open={changeOpen}
        mode="change"
        replacingName={name}
        setCount={card.sets.length}
        sessionExerciseIds={sessionExerciseIds}
        error={changeError}
        onSelect={(exerciseId) => void onPick(exerciseId)}
        onClose={closeChange}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={
          wholeSession
            ? historyCopy.dialogs.deleteExerciseSession.title
            : historyCopy.dialogs.deleteExercise.title(name)
        }
        body={
          wholeSession
            ? historyCopy.dialogs.deleteExerciseSession.body(name)
            : historyCopy.dialogs.deleteExercise.body(card.sets.length)
        }
        cancelLabel={
          wholeSession
            ? historyCopy.dialogs.deleteExerciseSession.keep
            : historyCopy.dialogs.deleteExercise.keep
        }
        confirmLabel={
          wholeSession
            ? historyCopy.dialogs.deleteExerciseSession.confirm
            : historyCopy.dialogs.deleteExercise.confirm
        }
        tone="danger"
        error={deleteError}
        onConfirm={() => runDelete(true)}
        onCancel={() => setDeleteOpen(false)}
      />
    </Stack>
  );
}

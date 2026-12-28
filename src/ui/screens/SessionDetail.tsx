import {
  Box,
  Button,
  Flex,
  Heading,
  IconButton,
  Menu,
  Portal,
  Stack,
  Text,
  VisuallyHidden,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { Redirect, useLocation, useParams } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import { deleteSession } from '../../app/commands/historyEdit';
import type { SessionRecapData } from '../../db/recapRepo';
import { db, type SetEntry } from '../../db/schema';
import type { SessionCard } from '../../db/sessionRepo';
import { recapAfterFinish } from '../../platform/inAppHistory';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { BackIcon, MoreIcon } from '../components/icons';
import { formatStartTime, historyCopy } from '../copy/history';
import { recapCopy } from '../copy/recap';
import { sessionCopy } from '../copy/session';
import { formatSessionDate } from '../copy/volume';
import { FAILED, LOADING, useLiveData } from '../data/liveData';
import { sessionRecapQuery } from '../data/queries';
import { EditSetSheet } from '../history/EditSetSheet';
import { HistoryExerciseCard } from '../history/HistoryExerciseCard';
import { Recap } from '../history/Recap';
import { RecapDoneFooter } from '../history/RecapDoneFooter';
import { RenameLabelSheet } from '../history/RenameLabelSheet';
import { SaveAsWorkoutSheet } from '../history/SaveAsWorkoutSheet';
import { SessionStats } from '../history/SessionStats';
import { useBackClose } from '../hooks/useBackClose';
import { useLeave } from '../hooks/useTrackedHashLocation';
import { exerciseHistoryPath } from '../stats/routes';
import { headerActions } from '../theme/actions';
import { insetBottom, insetTop } from '../theme/insets';

/** A neutral screen for a session that was deleted or never existed. */
function MissingSession() {
  const [, navigate] = useLocation();
  return (
    <Stack as="main" gap="4" px="4" pt={insetTop} pb={`calc(${insetBottom} + 16px)`} minH="100dvh">
      <Text fontSize="16px">{historyCopy.detail.missing}</Text>
      <Button
        type="button"
        colorPalette="gray"
        variant="subtle"
        onClick={() => navigate('/history', { replace: true })}
      >
        {historyCopy.detail.backToHistory}
      </Button>
    </Stack>
  );
}

/** The recap read failed: the header stays so the user can leave, the alert takes the body. */
function RecapFailed() {
  const leave = useLeave();
  return (
    <Flex direction="column" h="100dvh">
      <Box as="header" pt={insetTop} px="4" pb="2">
        <IconButton
          type="button"
          variant="ghost"
          boxSize="12"
          borderRadius="full"
          color="fg"
          aria-label={historyCopy.detail.back}
          onClick={leave}
        >
          <BackIcon />
        </IconButton>
      </Box>
      <Stack as="main" flex="1" minH="0" px="4" pt="2">
        <Text fontSize="16px" role="alert">
          {recapCopy.error}
        </Text>
      </Stack>
    </Flex>
  );
}

/** What the Edit-set sheet works on; kept after it closes so its text does not vanish mid-exit. */
type EditTarget =
  | { mode: 'edit'; card: SessionCard; set: SetEntry }
  | { mode: 'add'; card: SessionCard };

type FinishedData = SessionRecapData & { recap: NonNullable<SessionRecapData['recap']> };

function DetailBody({ data }: { data: FinishedData }) {
  const [, navigate] = useLocation();
  const leave = useLeave();
  const { detail, recap } = data;
  const { view, figures, cardFigures, workoutName } = detail;
  const { session } = view;
  // Read once at mount (the key remounts on another session): the marker lives in this entry's
  // history.state, so Back from Exercise history returns here with it set again.
  const [justFinished] = useState(() => recapAfterFinish());
  // The just-finished recap never opens the History list or /session: Done, the back arrow and
  // Delete all go to Train (D-13, A8).
  const toTrain = () => navigate('/', { replace: true });
  const afterDelete = () => navigate(justFinished ? '/' : '/history', { replace: true });
  const [announcement, setAnnouncement] = useState('');
  const [editing, setEditing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const doneButton = useRef<HTMLButtonElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  // The last mode focus was moved for: the first render, and a repeat, move nothing.
  const focusedMode = useRef(false);
  const [target, setTarget] = useState<EditTarget | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // The ref closes the gap between a tap and the next render (single-flight).
  const deleting = useRef(false);

  useBackClose(menuOpen, () => setMenuOpen(false));
  // Registered before any sheet or card menu opened in edit mode, so those close first (LIFO) and
  // this runs only when nothing is open.
  useBackClose(editing, leaveEditMode);

  useEffect(() => {
    if (focusedMode.current === editing) return;
    focusedMode.current = editing;
    // A frame later: the menu that triggered a switch returns focus to its trigger on close.
    const frame = requestAnimationFrame(() => {
      (editing ? doneButton.current : menuTrigger.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [editing]);

  function switchMode(next: boolean, announce: string) {
    setEditing(next);
    if (scroller.current) scroller.current.scrollTop = 0;
    setAnnouncement(announce);
  }

  function enterEditMode() {
    switchMode(true, recapCopy.announce.editing);
  }

  function leaveEditMode() {
    switchMode(false, recapCopy.announce.recap);
  }

  function onEditSet(card: SessionCard, set: SetEntry) {
    setTarget({ mode: 'edit', card, set });
    setSheetOpen(true);
  }

  function onAddSet(card: SessionCard) {
    setTarget({ mode: 'add', card });
    setSheetOpen(true);
  }

  async function confirmDeleteSession() {
    if (deleting.current) return;
    deleting.current = true;
    setDeleteError(null);
    try {
      const outcome = await deleteSession(db, session.id);
      if (outcome.kind === 'failed') {
        setDeleteError(historyCopy.dialogs.deleteSession.failed);
        return;
      }
      if (outcome.kind === 'deleted') {
        void requestBackup('history-edit');
      }
      // Deleted, or already gone: either way there is nothing left to show here.
      setDeleteOpen(false);
      afterDelete();
    } finally {
      deleting.current = false;
    }
  }

  // Edit mode hides the footer: only the header Done (Done editing) is on screen then.
  const showFooter = justFinished && !editing;
  const totalSets = view.cards.reduce((sum, card) => sum + card.sets.length, 0);
  // The card as the live query has it now: the sheet's own snapshot is taken when it opens.
  const liveCard =
    target === null
      ? undefined
      : view.cards.find((card) => card.sessionExercise.id === target.card.sessionExercise.id);

  return (
    <Flex direction="column" h="100dvh">
      <Box as="header" pt={insetTop} px="4" pb="2">
        <Flex align="center" gap="2" wrap="wrap">
          <IconButton
            type="button"
            variant="ghost"
            boxSize="12"
            borderRadius="full"
            flexShrink="0"
            color="fg"
            aria-label={historyCopy.detail.back}
            onClick={editing ? leaveEditMode : justFinished ? toTrain : leave}
          >
            <BackIcon />
          </IconButton>
          <Box flex="1" minW="0">
            <Heading
              as="h1"
              fontFamily="heading"
              fontSize="20px"
              fontWeight="semibold"
              lineHeight="1.2"
              lineClamp="1"
            >
              {sessionCopy.displayLabel(session.label)}
            </Heading>
            <Text fontSize="13px" color="fg.muted">
              {historyCopy.detail.meta(
                formatSessionDate(session.localDate),
                formatStartTime(session.startedAt, session.timezone),
              )}
            </Text>
          </Box>
          <Flex {...headerActions}>
            {editing ? (
              <Button
                type="button"
                colorPalette="gray"
                variant="subtle"
                h="12"
                px="4"
                fontSize="16px"
                fontWeight="semibold"
                flexShrink="0"
                aria-label={recapCopy.doneEditing}
                ref={doneButton}
                onClick={leaveEditMode}
              >
                {recapCopy.done}
              </Button>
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
                  borderRadius="full"
                  flexShrink="0"
                  color="fg.muted"
                  aria-label={historyCopy.detail.menu}
                  ref={menuTrigger}
                >
                  <MoreIcon />
                </IconButton>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                    {editing ? null : (
                      <Menu.Item
                        value="edit-session"
                        minH="12"
                        px="4"
                        fontSize="16px"
                        fontWeight="semibold"
                        cursor="pointer"
                        onSelect={() => {
                          setMenuOpen(false);
                          enterEditMode();
                        }}
                      >
                        {recapCopy.menu.editSession}
                      </Menu.Item>
                    )}
                    <Menu.Item
                      value="rename-label"
                      minH="12"
                      px="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      cursor="pointer"
                      onSelect={() => {
                        setMenuOpen(false);
                        setRenameOpen(true);
                      }}
                    >
                      {historyCopy.menu.renameLabel}
                    </Menu.Item>
                    <Menu.Item
                      value="save-as-workout"
                      minH="12"
                      px="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      cursor="pointer"
                      onSelect={() => {
                        setMenuOpen(false);
                        setSaveAsOpen(true);
                      }}
                    >
                      {historyCopy.menu.saveAsWorkout}
                    </Menu.Item>
                    <Menu.Separator />
                    <Menu.Item
                      value="delete-session"
                      minH="12"
                      px="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      color="danger.fg"
                      cursor="pointer"
                      onSelect={() => {
                        setMenuOpen(false);
                        setDeleteError(null);
                        setDeleteOpen(true);
                      }}
                    >
                      {historyCopy.detail.deleteSession}
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Flex>
        </Flex>
      </Box>

      <Stack
        as="main"
        ref={scroller}
        flex="1"
        minH="0"
        overflowY="auto"
        px="4"
        pt="2"
        pb={showFooter ? '4' : `calc(${insetBottom} + 16px)`}
        gap="4"
      >
        {editing ? (
          <>
            <SessionStats figures={figures} />
            {workoutName === null ? null : (
              <Text fontSize="13px" color="fg.muted">
                {historyCopy.detail.fromWorkout(workoutName)}
              </Text>
            )}
            <Text fontSize="13px" color="fg.muted">
              {historyCopy.detail.hint}
            </Text>
            {/* Long sessions scroll; cards never collapse (UI-SPEC unresolved row, planner assumption). */}
            <Stack gap="2">
              {view.cards.map((card) => (
                <HistoryExerciseCard
                  key={card.sessionExercise.id}
                  card={card}
                  figures={
                    cardFigures.get(card.sessionExercise.id) ?? { workingSets: 0, volumeCentikg: 0 }
                  }
                  onEditSet={onEditSet}
                  onAddSet={onAddSet}
                  sessionExerciseIds={view.cards.map((entry) => entry.sessionExercise.exerciseId)}
                  sessionSetCount={totalSets}
                  onAnnounce={setAnnouncement}
                  onSessionDeleted={afterDelete}
                  menuLeading={
                    <Menu.Item
                      value="exercise-history"
                      minH="12"
                      px="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      cursor="pointer"
                      onSelect={() =>
                        navigate(exerciseHistoryPath(card.sessionExercise.exerciseId))
                      }
                    >
                      {historyCopy.menu.exerciseHistory}
                    </Menu.Item>
                  }
                />
              ))}
            </Stack>
          </>
        ) : (
          <Recap detail={detail} recap={recap} />
        )}
      </Stack>

      {showFooter ? <RecapDoneFooter onDone={toTrain} /> : null}

      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
      {target === null ? null : (
        <EditSetSheet
          open={sheetOpen}
          mode={target.mode}
          card={liveCard ?? target.card}
          set={target.mode === 'edit' ? target.set : undefined}
          sessionSetCount={totalSets}
          onClose={() => setSheetOpen(false)}
          onDone={(text, sessionDeleted) => {
            if (sessionDeleted) afterDelete();
            else setAnnouncement(text);
          }}
        />
      )}
      <RenameLabelSheet
        open={renameOpen}
        session={session}
        onClose={() => setRenameOpen(false)}
        onRenamed={(label) => setAnnouncement(historyCopy.rename.announced(label))}
      />
      <SaveAsWorkoutSheet
        open={saveAsOpen}
        session={session}
        exerciseCount={view.cards.length}
        onClose={() => setSaveAsOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={historyCopy.dialogs.deleteSession.title}
        body={historyCopy.dialogs.deleteSession.body(totalSets)}
        cancelLabel={historyCopy.dialogs.deleteSession.keep}
        confirmLabel={historyCopy.dialogs.deleteSession.confirm}
        tone="danger"
        error={deleteError}
        onConfirm={confirmDeleteSession}
        onCancel={() => setDeleteOpen(false)}
      />
    </Flex>
  );
}

/**
 * A past session: figures, then every exercise with its sets, each set a button that edits it
 * (HIST-02). Full screen, outside the tab shell. The active session is not a past session: its id
 * lands on the live screen. Nothing renders before the first live answer.
 */
export function SessionDetail() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const data = useLiveData(sessionRecapQuery(sessionId ?? ''));

  if (data === LOADING) return null;
  if (data === FAILED) return <RecapFailed />;
  if (data === null) return <MissingSession />;
  if (data.recap === null || data.detail.view.session.status === 'active') {
    return <Redirect to="/session" replace />;
  }
  // Keyed by the session: a recap pushed from this one remounts with fresh edit-mode state.
  return <DetailBody key={data.detail.view.session.id} data={{ ...data, recap: data.recap }} />;
}

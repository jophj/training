import { Button, Dialog, Portal, Stack, Text } from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import { discardSession } from '../../app/commands/discardSession';
import { finishSession } from '../../app/commands/finishSession';
import { db } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { lastActivityAt } from '../../domain/session/lifecycle';
import { localDaysBetween } from '../../domain/time';
import { openFinishedRecap } from '../../platform/inAppHistory';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { relativeDay } from '../copy/relative';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';

export interface StaleSessionDialogProps {
  view: SessionView;
  /** The time the staleness was judged at, in ms. */
  now: number;
  /** Called after any outcome, including Back and a dismiss, which change nothing. */
  onClose: () => void;
}

/**
 * Shown over Train when the active session has been idle for more than six hours. It asks instead
 * of resuming or ending the session on its own: Resume session returns to /session, Finish at last
 * set ends it at its latest logged set (never at the time of the tap) and opens that session's
 * recap, the same just-finished recap the Finish sheet opens (D-12), and Discard session asks a
 * second time before deleting. Android Back, Escape and the backdrop close the dialog and leave the
 * session active (T-02-17).
 */
export function StaleSessionDialog({ view, now, onClose }: StaleSessionDialogProps) {
  const [, navigate] = useLocation();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Single-flight: the ref closes the gap between a tap and the next render.
  const running = useRef(false);

  const { session } = view;
  const sets = view.cards.flatMap((card) => card.sets);
  const noSets = sets.length === 0;
  const lastActivity = relativeDay(localDaysBetween(lastActivityAt(session, sets), now));

  // The discard confirmation registers its own Back handler on top of this one, so Back closes
  // only the confirmation first.
  useBackClose(true, onClose);

  function resume() {
    navigate('/session', { replace: true });
    onClose();
  }

  async function finishAtLastSet() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const outcome = await finishSession(db, session.id);
      if (outcome.kind === 'failed') {
        setFailed(true);
        return;
      }
      if (outcome.kind === 'finished') {
        void requestBackup('session-finished');
        // The recap of the finished session opens first, then the dialog closes (the order of
        // `resume`): the dialog sits over Train, outside the Switch, so it survives the navigation.
        openFinishedRecap(session.id, navigate);
      }
      onClose();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function confirmDiscard() {
    setFailed(false);
    const outcome = await discardSession(db, session.id);
    if (outcome.kind === 'failed') {
      setFailed(true);
      return;
    }
    setDiscardOpen(false);
    onClose();
  }

  return (
    <>
      <Dialog.Root
        open
        onOpenChange={(details) => {
          // While the discard confirmation is up it owns Escape, Back and outside taps.
          if (!details.open && !discardOpen) onClose();
        }}
        role="dialog"
        placement="center"
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner px="4">
            <Dialog.Content bg="bg.panel" borderRadius="2xl" p="4" gap="4" w="full" maxW="sm">
              <Dialog.Header p="0">
                <Dialog.Title asChild>
                  <Text as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
                    {sessionCopy.dialogs.stale.title}
                  </Text>
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body p="0">
                <Dialog.Description asChild>
                  <Text fontSize="16px" color="fg.muted" overflowWrap="anywhere">
                    {sessionCopy.dialogs.stale.body(
                      sessionCopy.displayLabel(session.label),
                      lastActivity,
                    )}
                  </Text>
                </Dialog.Description>
                {failed && !discardOpen ? (
                  <Text role="alert" fontSize="14px" color="danger.fg" mt="3">
                    {sessionCopy.dialogs.failed}
                  </Text>
                ) : null}
              </Dialog.Body>
              <Dialog.Footer p="0" display="block">
                <Stack gap="2">
                  <Button
                    type="button"
                    colorPalette="accent"
                    h="14"
                    w="full"
                    disabled={busy}
                    onClick={resume}
                  >
                    {sessionCopy.dialogs.stale.resume}
                  </Button>
                  {noSets ? null : (
                    <Button
                      type="button"
                      variant="outline"
                      colorPalette="gray"
                      h="14"
                      w="full"
                      disabled={busy}
                      onClick={() => void finishAtLastSet()}
                    >
                      {sessionCopy.dialogs.stale.finishAtLastSet}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    colorPalette="danger"
                    h="14"
                    w="full"
                    disabled={busy}
                    onClick={() => setDiscardOpen(true)}
                  >
                    {sessionCopy.dialogs.stale.discard}
                  </Button>
                </Stack>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
      <ConfirmDialog
        open={discardOpen}
        title={sessionCopy.dialogs.discard.title}
        body={sessionCopy.dialogs.discard.body(sets.length)}
        cancelLabel={sessionCopy.dialogs.discard.keep}
        confirmLabel={sessionCopy.dialogs.discard.confirm}
        tone="danger"
        onConfirm={confirmDiscard}
        onCancel={() => {
          setDiscardOpen(false);
          setFailed(false);
        }}
        error={failed ? sessionCopy.dialogs.failed : null}
      />
    </>
  );
}

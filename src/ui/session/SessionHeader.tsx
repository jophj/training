import { Box, Button, Flex, Heading, IconButton, Menu, Portal, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import { discardSession } from '../../app/commands/discardSession';
import { finishSession } from '../../app/commands/finishSession';
import { appRestService } from '../../app/rest/restService';
import { db } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import {
  DEFAULT_SESSION_SETTINGS,
  HARD_SET_MAX_RIR_HALVES_DEFAULT,
  loadSessionSettings,
  readHardSetMaxRirHalves,
  saveSetting,
} from '../../db/settingsRepo';
import { elapsedMinutes, finishEndedAt } from '../../domain/session/lifecycle';
import { isHardSet } from '../../domain/stats/hardSets';
import { appliedChangeKeys } from '../../domain/templates/apply';
import { openFinishedRecap } from '../../platform/inAppHistory';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CheckIcon, MoreIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { settingsCopy } from '../copy/settings';
import { useBackClose } from '../hooks/useBackClose';
import { useNow } from '../hooks/useNow';
import { headerActions, headerButton, headerTitleMinW } from '../theme/actions';
import { insetTop } from '../theme/insets';
import { FinishSheet, useOfferedChanges } from './FinishSheet';
import { ReorderSheet } from './ReorderSheet';
import { SessionLabelSheet } from './SessionLabelSheet';

type Dialog = 'none' | 'finish' | 'sheet' | 'discard' | 'reorder' | 'label';

/**
 * The live header: the session label, "{min} min · {n} sets", Finish session and the session
 * menu. Finish and Discard each ask once. Confirming Finish ends the session at its last set,
 * requests the rolling backup and opens the recap of that session; with no sets it asks to discard
 * instead (and lands on Train),
 * because an empty session is never saved. Nothing is ended or deleted without a confirmation.
 */
export function SessionHeader({ view }: { view: SessionView }) {
  const [, navigate] = useLocation();
  const now = useNow();
  const [dialog, setDialog] = useState<Dialog>('none');
  const [menuOpen, setMenuOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  // The switches of the Finish sheet: kept when the sheet is closed and opened again.
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(() => new Set());
  const offered = useOfferedChanges(view);
  const { keepAwake } = useLiveQuery(() => loadSessionSettings(db), []) ?? DEFAULT_SESSION_SETTINGS;
  const hardSetThreshold =
    useLiveQuery(
      async () => readHardSetMaxRirHalves((await db.settings.get('hardSetMaxRirHalves'))?.value),
      [],
    ) ?? HARD_SET_MAX_RIR_HALVES_DEFAULT;

  useBackClose(menuOpen, () => setMenuOpen(false));

  const sets = view.cards.flatMap((card) => card.sets);
  const hardSets = sets.filter((set) => isHardSet(set, hardSetThreshold)).length;
  const { startedAt } = view.session;
  const lastSetAt = finishEndedAt(sets) ?? startedAt;
  const noSets = sets.length === 0;
  const finishCopy = noSets ? sessionCopy.dialogs.finishEmpty : sessionCopy.dialogs.finish;

  function closeDialog() {
    setDialog('none');
    setFailed(false);
  }

  async function setKeepAwake(checked: boolean) {
    const outcome = await saveSetting(db, 'keepAwake', checked);
    if (outcome === 'saved') void requestBackup('settings-change');
  }

  function toggleChange(key: string, on: boolean) {
    setAccepted((current) => {
      const next = new Set(current);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function confirmFinish() {
    setFailed(false);
    // Only keys of changes the sheet offers; the transaction checks them again.
    const acceptedChangeKeys =
      offered === 'none'
        ? []
        : offered.changes.filter((change) => accepted.has(change.key)).map((change) => change.key);
    const outcome = await finishSession(db, view.session.id, { acceptedChangeKeys });
    if (outcome.kind === 'failed') {
      setFailed(true);
      return;
    }
    if (outcome.kind === 'finished') {
      void requestBackup('session-finished');
      // Open the recap first: the live screen redirects to Train once its session is no longer
      // active, so clearing the timer before navigating would flash Train (D-12).
      openFinishedRecap(view.session.id, navigate);
      // The timer and its system alert go with the session.
      await appRestService.clear();
      return;
    }
    // The timer and its system alert go with the session. A session that was not active any more
    // keeps them; the runtime's reconcile removes an orphaned row.
    if (outcome.kind === 'discarded') {
      await appRestService.clear();
    }
    navigate('/', { replace: true });
  }

  async function confirmDiscard() {
    setFailed(false);
    const outcome = await discardSession(db, view.session.id);
    if (outcome.kind === 'failed') {
      setFailed(true);
      return;
    }
    if (outcome.kind === 'discarded') {
      await appRestService.clear();
    }
    navigate('/', { replace: true });
  }

  return (
    <Box as="header" px="4" pt={insetTop} pb="2">
      <Flex align="center" gap="2" wrap="wrap">
        <Box flex="1" minW={headerTitleMinW}>
          <Heading
            as="h1"
            fontFamily="heading"
            fontSize="20px"
            fontWeight="semibold"
            lineHeight="1.2"
            lineClamp="1"
          >
            {sessionCopy.displayLabel(view.session.label)}
          </Heading>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.header.meta(elapsedMinutes(startedAt, now), sets.length)}
          </Text>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.header.hardSets(hardSets)}
          </Text>
        </Box>
        <Flex {...headerActions}>
          <Button
            type="button"
            variant="outline"
            colorPalette="gray"
            size="xl"
            {...headerButton}
            onClick={() => setDialog(offered === 'none' ? 'finish' : 'sheet')}
          >
            {sessionCopy.header.finish}
          </Button>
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
                aria-label={sessionCopy.header.menu}
              >
                <MoreIcon />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content bg="bg.panel" borderRadius="2xl" minW="48">
                  {view.cards.length >= 2 ? (
                    <Menu.Item
                      value="reorder"
                      minH="12"
                      px="4"
                      fontSize="16px"
                      fontWeight="semibold"
                      cursor="pointer"
                      onSelect={() => {
                        setMenuOpen(false);
                        setDialog('reorder');
                      }}
                    >
                      {sessionCopy.reorder.menuItem}
                    </Menu.Item>
                  ) : null}
                  <Menu.Item
                    value="label"
                    minH="12"
                    px="4"
                    fontSize="16px"
                    fontWeight="semibold"
                    cursor="pointer"
                    onSelect={() => {
                      setMenuOpen(false);
                      setDialog('label');
                    }}
                  >
                    {view.session.label === ''
                      ? sessionCopy.header.addLabel
                      : sessionCopy.header.changeLabel}
                  </Menu.Item>
                  <Menu.CheckboxItem
                    value="keepAwake"
                    checked={keepAwake}
                    onCheckedChange={(checked) => void setKeepAwake(checked)}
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
                    {settingsCopy.session.menuKeepAwake}
                  </Menu.CheckboxItem>
                  <Menu.Separator />
                  <Menu.Item
                    value="discard"
                    minH="12"
                    px="4"
                    fontSize="16px"
                    fontWeight="semibold"
                    color="danger.fg"
                    cursor="pointer"
                    onSelect={() => {
                      setMenuOpen(false);
                      setDialog('discard');
                    }}
                  >
                    {sessionCopy.header.discard}
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </Flex>
      </Flex>
      <ReorderSheet open={dialog === 'reorder'} view={view} onClose={closeDialog} />
      <SessionLabelSheet open={dialog === 'label'} session={view.session} onClose={closeDialog} />
      {offered === 'none' ? null : (
        <FinishSheet
          open={dialog === 'sheet'}
          workoutName={offered.template.name}
          changes={offered.changes}
          names={offered.names}
          accepted={accepted}
          appliedCount={appliedChangeKeys(offered.template, offered.changes, accepted).length}
          onToggle={toggleChange}
          summary={sessionCopy.dialogs.finish.body(
            sets.length,
            elapsedMinutes(startedAt, lastSetAt),
          )}
          error={failed ? sessionCopy.finishSheet.failed : null}
          onConfirm={confirmFinish}
          onCancel={closeDialog}
        />
      )}
      <ConfirmDialog
        open={dialog === 'finish' || (dialog === 'sheet' && offered === 'none')}
        title={finishCopy.title}
        body={
          noSets
            ? sessionCopy.dialogs.finishEmpty.body
            : sessionCopy.dialogs.finish.body(sets.length, elapsedMinutes(startedAt, lastSetAt))
        }
        cancelLabel={finishCopy.keep}
        confirmLabel={finishCopy.confirm}
        tone={noSets ? 'danger' : 'accent'}
        onConfirm={confirmFinish}
        onCancel={closeDialog}
        error={failed ? sessionCopy.dialogs.failed : null}
      />
      <ConfirmDialog
        open={dialog === 'discard'}
        title={sessionCopy.dialogs.discard.title}
        body={sessionCopy.dialogs.discard.body(sets.length)}
        cancelLabel={sessionCopy.dialogs.discard.keep}
        confirmLabel={sessionCopy.dialogs.discard.confirm}
        tone="danger"
        onConfirm={confirmDiscard}
        onCancel={closeDialog}
        error={failed ? sessionCopy.dialogs.failed : null}
      />
    </Box>
  );
}

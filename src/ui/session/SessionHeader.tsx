import { Box, Button, Flex, Heading, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { requestBackup } from '../../app/backup/scheduler';
import { finishSession } from '../../app/commands/finishSession';
import { db } from '../../db/schema';
import type { SessionView } from '../../db/sessionRepo';
import { elapsedMinutes, finishEndedAt } from '../../domain/session/lifecycle';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { sessionCopy } from '../copy/session';
import { useNow } from '../hooks/useNow';
import { insetTop } from '../theme/insets';

/**
 * The live header: the session label, "{min} min · {n} sets" and Finish session. Finish asks
 * once. Confirming ends the session at its last set, requests the rolling backup and returns to
 * Train. Nothing is ended without that confirmation.
 */
export function SessionHeader({ view }: { view: SessionView }) {
  const [, navigate] = useLocation();
  const now = useNow();
  const [finishOpen, setFinishOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const sets = view.cards.flatMap((card) => card.sets);
  const { startedAt } = view.session;
  const lastSetAt = finishEndedAt(sets) ?? startedAt;

  function closeFinish() {
    setFinishOpen(false);
    setFailed(false);
  }

  async function confirmFinish() {
    setFailed(false);
    const outcome = await finishSession(db, view.session.id);
    if (outcome.kind === 'failed') {
      setFailed(true);
      return;
    }
    if (outcome.kind === 'finished') {
      void requestBackup('session-finished');
    }
    navigate('/', { replace: true });
  }

  return (
    <Box as="header" px="4" pt={insetTop} pb="2">
      <Flex align="center" gap="3">
        <Box flex="1" minW="0">
          <Heading
            as="h1"
            fontFamily="heading"
            fontSize="20px"
            fontWeight="semibold"
            lineHeight="1.2"
            lineClamp="1"
          >
            {view.session.label}
          </Heading>
          <Text fontSize="13px" color="fg.muted">
            {sessionCopy.header.meta(elapsedMinutes(startedAt, now), sets.length)}
          </Text>
        </Box>
        <Button
          type="button"
          variant="outline"
          colorPalette="gray"
          size="xl"
          onClick={() => setFinishOpen(true)}
        >
          {sessionCopy.header.finish}
        </Button>
      </Flex>
      <ConfirmDialog
        open={finishOpen}
        title={sessionCopy.dialogs.finish.title}
        body={sessionCopy.dialogs.finish.body(sets.length, elapsedMinutes(startedAt, lastSetAt))}
        cancelLabel={sessionCopy.dialogs.finish.keep}
        confirmLabel={sessionCopy.dialogs.finish.confirm}
        tone="accent"
        onConfirm={confirmFinish}
        onCancel={closeFinish}
        error={failed ? sessionCopy.dialogs.failed : null}
      />
    </Box>
  );
}

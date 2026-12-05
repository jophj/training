import { Button, Text } from '@chakra-ui/react';
import { type ChangeEvent, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { type ImportOutcome, importBackup } from '../../app/commands/importBackup';
import { seedBundledExercises } from '../../app/commands/seedExercises';
import { db } from '../../db/schema';
import type { BackupV1 } from '../../domain/backup/format';
import { checkImportSize, type ImportRejection, parseBackup } from '../../domain/backup/parse';
import { summarizeBackup } from '../../domain/backup/summary';
import { formatDate } from '../../domain/time';
import { writePreImportSnapshot } from '../../platform/snapshotStore';
import { dataCopy } from '../copy/data';

type Pending = {
  backup: BackupV1;
  sessions: number;
  lastStartedAt: number | null;
  current: number;
};

type State =
  | { kind: 'idle' }
  | { kind: 'rejected'; reason: ImportRejection }
  | { kind: 'confirm'; pending: Pending }
  | { kind: 'outcome'; outcome: ImportOutcome };

function outcomeLine(outcome: ImportOutcome): string {
  if (outcome.ok) {
    return dataCopy.import.done(outcome.sessions);
  }
  return outcome.reason === 'active_session'
    ? dataCopy.import.activeSession
    : dataCopy.import.stopped;
}

function statusLine(state: State): string {
  switch (state.kind) {
    case 'rejected':
      return dataCopy.import.rejected[state.reason];
    case 'confirm':
      return dataCopy.import.fileSummary(
        state.pending.sessions,
        state.pending.lastStartedAt === null ? null : formatDate(state.pending.lastStartedAt),
        state.pending.current,
      );
    case 'outcome':
      return outcomeLine(state.outcome);
    default:
      return '';
  }
}

export function ImportFlow() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const running = useRef(false);

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Reset so choosing the same file again fires another change event.
    input.value = '';
    if (!file) return;

    const tooLarge = checkImportSize(file.size);
    if (tooLarge) {
      setState({ kind: 'rejected', reason: tooLarge });
      return;
    }

    let text: string;
    try {
      text = await file.text();
    } catch {
      setState({ kind: 'rejected', reason: 'invalid' });
      return;
    }
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setState({ kind: 'rejected', reason: parsed.reason });
      return;
    }
    const { sessions, lastStartedAt } = summarizeBackup(parsed.backup);
    let current: number;
    try {
      current = await db.sessions.count();
    } catch {
      // Storage unreadable: nothing was imported, so say so through the existing outcome line.
      setState({ kind: 'outcome', outcome: { ok: false, reason: 'write_failed' } });
      return;
    }
    setState({
      kind: 'confirm',
      pending: { backup: parsed.backup, sessions, lastStartedAt, current },
    });
  }

  async function onConfirm() {
    if (state.kind !== 'confirm' || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const outcome = await importBackup(db, state.pending.backup, {
        writeSnapshot: (json, at) => writePreImportSnapshot(db, json, at),
        // An import is a data change outside a live session (D-03): the rolling backup follows.
        afterImport: () => {
          void requestBackup('import');
        },
      });
      if (outcome.ok) {
        // An import replaces the exercises table: put the bundled catalogue back before the
        // done line shows (never throws; a failure is retried on the next boot).
        await seedBundledExercises(db);
      }
      setState({ kind: 'outcome', outcome });
    } catch {
      setState({ kind: 'outcome', outcome: { ok: false, reason: 'write_failed' } });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const confirming = state.kind === 'confirm';

  return (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        tabIndex={-1}
        data-testid="import-file-input"
        onChange={onFileChosen}
      />
      <Button
        variant="subtle"
        colorPalette="gray"
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        {dataCopy.import.button}
      </Button>
      {state.kind === 'idle' ? null : (
        <Text fontSize="13px" color="fg.muted" role="status" data-testid="import-status">
          {statusLine(state)}
        </Text>
      )}
      {confirming ? (
        <>
          <Text fontSize="13px" color="fg.muted">
            {dataCopy.import.snapshotNote}
          </Text>
          <Button colorPalette="accent" disabled={busy} aria-busy={busy} onClick={onConfirm}>
            {busy ? dataCopy.import.running : dataCopy.import.confirm}
          </Button>
          <Button
            variant="subtle"
            colorPalette="gray"
            disabled={busy}
            onClick={() => setState({ kind: 'idle' })}
          >
            {dataCopy.import.keep}
          </Button>
        </>
      ) : null}
    </>
  );
}

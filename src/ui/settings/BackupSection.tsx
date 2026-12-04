import { Button, DataList, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { reconcileBackup, requestBackup } from '../../app/backup/scheduler';
import { db } from '../../db/schema';
import { formatDateTime } from '../../domain/time';
import { backupFolder } from '../../platform/backupFolder';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { backupCopy } from '../copy/backup';

const META_KEYS = [
  'backupFolderUri',
  'backupFolderName',
  'lastBackupAt',
  'backupLastError',
] as const;

/**
 * The automatic backup card (D-02, D-12). Android only: on the web nothing is rendered, because
 * the rolling backup folder does not exist there.
 */
export function BackupSection() {
  if (!backupFolder.isSupported()) return null;
  return <BackupCard />;
}

function BackupCard() {
  const rows = useLiveQuery(() => db.meta.bulkGet([...META_KEYS]), []);
  // The folder uri whose permission check has resolved; the rows stay empty until it has.
  const [checkedUri, setCheckedUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the disabled state reaching the DOM.
  const picking = useRef(false);
  // A folder this card just picked needs no Settings-open check: its first write is already on
  // its way through the scheduler, and a second check would write it twice.
  const pickedUri = useRef<string | null>(null);

  const [uriRow, nameRow, lastRow, errorRow] = rows ?? [];
  const uri = typeof uriRow?.value === 'string' && uriRow.value !== '' ? uriRow.value : null;
  const folderName = typeof nameRow?.value === 'string' ? nameRow.value : '';
  const lastBackupAt = typeof lastRow?.value === 'number' ? lastRow.value : null;
  const hasError = errorRow !== undefined;
  const ready = rows !== undefined && (uri === null || checkedUri === uri);

  // Opening Settings checks that the persisted permission and the folder still exist. A lost
  // permission or a deleted folder turns the backup off; the section then offers Choose (D-02).
  useEffect(() => {
    if (uri === null) return;
    if (pickedUri.current === uri) {
      setCheckedUri(uri);
      return;
    }
    // reconcileBackup never rejects: a failed check keeps the setting and the next write decides.
    let active = true;
    reconcileBackup().finally(() => {
      if (active) setCheckedUri(uri);
    });
    return () => {
      active = false;
    };
  }, [uri]);

  async function onPick() {
    if (picking.current) return;
    picking.current = true;
    setBusy(true);
    try {
      const picked = await backupFolder.pick();
      if (picked === null) return;
      if (uri !== null && uri !== picked.uri) {
        await backupFolder.release(uri).catch(() => {
          // The old grant is already gone.
        });
      }
      pickedUri.current = picked.uri;
      await db.meta.bulkPut([
        { key: 'backupFolderUri', value: picked.uri },
        { key: 'backupFolderName', value: picked.name },
      ]);
      // The first write is immediate and runs in the background; a failure shows the caption.
      void requestBackup('folder-chosen');
    } catch {
      // The picker failed to open; nothing changed.
    } finally {
      picking.current = false;
      setBusy(false);
    }
  }

  const folderValue = ready ? (uri === null ? backupCopy.folderOff : folderName) : '';
  const lastValue = ready
    ? lastBackupAt === null
      ? backupCopy.lastBackupNone
      : formatDateTime(lastBackupAt)
    : '';

  return (
    <SectionCard heading={backupCopy.heading}>
      <Stack gap="3" align="stretch">
        <DataList.Root orientation="horizontal">
          <SettingsRow label={backupCopy.folderLabel}>{folderValue}</SettingsRow>
          <SettingsRow label={backupCopy.lastBackupLabel}>{lastValue}</SettingsRow>
        </DataList.Root>
        {uri === null ? (
          <Button colorPalette="accent" disabled={!ready || busy} aria-busy={busy} onClick={onPick}>
            {backupCopy.choose}
          </Button>
        ) : (
          <Button
            variant="subtle"
            colorPalette="gray"
            disabled={!ready || busy}
            aria-busy={busy}
            onClick={onPick}
          >
            {backupCopy.change}
          </Button>
        )}
        <Text fontSize="13px" color="fg.muted">
          {backupCopy.hint}
        </Text>
        {ready && uri !== null && hasError ? (
          <Text fontSize="13px" color="fg.muted" role="status">
            {backupCopy.failed}
          </Text>
        ) : null}
      </Stack>
    </SectionCard>
  );
}

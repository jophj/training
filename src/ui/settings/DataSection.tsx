import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { exportData } from '../../app/commands/exportData';
import { db } from '../../db/schema';
import { formatDateTime } from '../../domain/time';
import { saveExport } from '../../platform/fileExport';
import { shareLastSnapshot } from '../../platform/snapshotStore';
import { dataCopy } from '../copy/data';
import styles from './DataSection.module.css';
import { ImportFlow } from './ImportFlow';

type Status =
  | { kind: 'idle' }
  | { kind: 'done'; fileName: string }
  | { kind: 'cancelled' }
  | { kind: 'failed' };

function statusLine(status: Status): string {
  switch (status.kind) {
    case 'done':
      return dataCopy.export.done(status.fileName);
    case 'cancelled':
      return dataCopy.export.cancelled;
    case 'failed':
      return dataCopy.export.failed;
    default:
      return '';
  }
}

type CopyLine = 'none' | 'missing' | 'failed';

/**
 * The pre-import copy kept in app-private storage (Android, D-08). On the web the snapshot is a
 * download the user already has (D-16), so no row is shown there.
 */
function PreImportCopyRow() {
  const snapshot = useLiveQuery(() => db.meta.bulkGet(['lastSnapshotAt', 'lastSnapshotRef']), []);
  const [line, setLine] = useState<CopyLine>('none');
  const sharing = useRef(false);

  if (!Capacitor.isNativePlatform() || !snapshot) return null;
  const [at, ref] = snapshot;
  const location = (ref?.value as { location?: string } | undefined)?.location;
  if (location !== 'private' || typeof at?.value !== 'number') return null;
  const savedAt = at.value;

  async function onShare() {
    if (sharing.current) return;
    sharing.current = true;
    try {
      const result = await shareLastSnapshot(db);
      setLine(result === 'missing' ? 'missing' : 'none');
    } catch {
      setLine('failed');
    } finally {
      sharing.current = false;
    }
  }

  return (
    <>
      <div className="row">
        <span>{dataCopy.preImport.label(formatDateTime(savedAt))}</span>
        <button type="button" className="btn-secondary" onClick={onShare}>
          {dataCopy.preImport.share}
        </button>
      </div>
      {line === 'none' ? null : (
        <p className="muted" role="status" data-testid="pre-import-status">
          {line === 'missing' ? dataCopy.preImport.notFound : dataCopy.preImport.failed}
        </p>
      )}
    </>
  );
}

export function DataSection() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // The ref closes the gap between a tap and the disabled state reaching the DOM.
  const running = useRef(false);

  async function onExport() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { fileName, json } = await exportData(db);
      const result = await saveExport(fileName, json, dataCopy.export.shareTitle);
      setStatus(result === 'cancelled' ? { kind: 'cancelled' } : { kind: 'done', fileName });
    } catch {
      setStatus({ kind: 'failed' });
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 className="muted">{dataCopy.heading}</h2>
      <div className={styles.stack}>
        <button
          type="button"
          className="btn-primary"
          disabled={busy}
          aria-busy={busy}
          onClick={onExport}
        >
          {busy ? dataCopy.export.running : dataCopy.export.button}
        </button>
        <p className="muted" role="status">
          {statusLine(status)}
        </p>
        <ImportFlow />
        <PreImportCopyRow />
      </div>
    </section>
  );
}

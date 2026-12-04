import { useRef, useState } from 'react';
import { exportData } from '../../app/commands/exportData';
import { db } from '../../db/schema';
import { saveExport } from '../../platform/fileExport';
import { dataCopy } from '../copy/data';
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
    </section>
  );
}

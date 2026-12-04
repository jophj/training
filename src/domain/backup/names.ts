import { localDay, localStamp, localStampSeconds } from '../time';

export const BACKUP_RE = /^training-backup-\d{4}-\d{2}-\d{2}\.json$/;
export const SNAPSHOT_RE = /^training-pre-import-\d{4}-\d{2}-\d{2}-\d{6}\.json$/;

/** Manual export, local time to the minute: "training-export-2026-12-04-1842.json". */
export function exportName(d: Date): string {
  return `training-export-${localStamp(d)}.json`;
}

/** Rolling daily backup: "training-backup-2026-12-04.json". */
export function backupName(d: Date): string {
  return `training-backup-${localDay(d)}.json`;
}

/** Pre-import snapshot, local time to the second: "training-pre-import-2026-12-04-184205.json". */
export function snapshotName(d: Date): string {
  return `training-pre-import-${localStampSeconds(d)}.json`;
}

// The names embed a zero-padded local date (and time), so plain string order is chronological.
function oldestBeyond(names: string[], pattern: RegExp, keep: number): string[] {
  const matching = [...new Set(names.filter((name) => pattern.test(name)))].sort();
  return matching.slice(0, Math.max(0, matching.length - keep));
}

/** Backup files to delete: the oldest beyond the newest `keep`. Only ever returns backup names. */
export function toPrune(names: string[], keep = 14): string[] {
  return oldestBeyond(names, BACKUP_RE, keep);
}

/** Snapshot files to delete: the oldest beyond the newest `keep`. Only ever returns snapshot names. */
export function toPruneSnapshots(names: string[], keep = 3): string[] {
  return oldestBeyond(names, SNAPSHOT_RE, keep);
}

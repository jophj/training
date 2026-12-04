import { describe, expect, it } from 'vitest';
import {
  BACKUP_RE,
  backupName,
  exportName,
  SNAPSHOT_RE,
  snapshotName,
  toPrune,
  toPruneSnapshots,
} from './names';

const at = new Date(2026, 11, 4, 18, 42, 5);

describe('file names', () => {
  it('builds the export, backup and snapshot names from local time', () => {
    expect(exportName(at)).toBe('training-export-2026-12-04-1842.json');
    expect(backupName(at)).toBe('training-backup-2026-12-04.json');
    expect(snapshotName(at)).toBe('training-pre-import-2026-12-04-184205.json');
  });

  it('gives the same export name within a minute and a different one at the next minute', () => {
    const first = exportName(new Date(2026, 11, 4, 18, 42, 5));
    expect(exportName(new Date(2026, 11, 4, 18, 42, 59))).toBe(first);
    expect(exportName(new Date(2026, 11, 4, 18, 43, 0))).not.toBe(first);
  });

  it('keeps seconds in snapshot names so two snapshots in one minute differ', () => {
    expect(snapshotName(new Date(2026, 11, 4, 18, 42, 5))).not.toBe(
      snapshotName(new Date(2026, 11, 4, 18, 42, 59)),
    );
  });
});

describe('name patterns', () => {
  it('BACKUP_RE accepts a backup name and rejects export and snapshot names', () => {
    expect(BACKUP_RE.test(backupName(at))).toBe(true);
    expect(BACKUP_RE.test(exportName(at))).toBe(false);
    expect(BACKUP_RE.test(snapshotName(at))).toBe(false);
  });

  it('SNAPSHOT_RE accepts a snapshot name and rejects backup and export names', () => {
    expect(SNAPSHOT_RE.test(snapshotName(at))).toBe(true);
    expect(SNAPSHOT_RE.test(backupName(at))).toBe(false);
    expect(SNAPSHOT_RE.test(exportName(at))).toBe(false);
  });
});

function backupNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => backupName(new Date(2026, 10, 1 + i)));
}

describe('pruning', () => {
  it('toPrune returns exactly the 2 oldest of 16 backups and ignores unrelated files', () => {
    const backups = backupNames(16);
    const names = [
      ...[...backups].reverse(),
      'notes.txt',
      exportName(at),
      snapshotName(at),
      'training-backup-2026-11-05.json.tmp',
    ];
    expect(toPrune(names)).toEqual([backups[0], backups[1]]);
  });

  it('toPrune keeps everything at or below the limit and never returns a non-backup name', () => {
    expect(toPrune(backupNames(14))).toEqual([]);
    expect(toPrune([exportName(at), 'a.json'], 0)).toEqual([]);
  });

  it('toPruneSnapshots returns exactly the 2 oldest of 5 snapshots', () => {
    const snapshots = Array.from({ length: 5 }, (_, i) =>
      snapshotName(new Date(2026, 11, 4, 18, 40 + i, 5)),
    );
    const names = [...snapshots].reverse().concat(backupNames(3), 'other.json');
    expect(toPruneSnapshots(names)).toEqual([snapshots[0], snapshots[1]]);
  });
});

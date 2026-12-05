import type { Backup } from './format';

/** What the import confirmation shows (D-08): session count and the latest session start. */
export function summarizeBackup(b: Backup): { sessions: number; lastStartedAt: number | null } {
  let lastStartedAt: number | null = null;
  for (const session of b.sessions) {
    if (lastStartedAt === null || session.startedAt > lastStartedAt) {
      lastStartedAt = session.startedAt;
    }
  }
  return { sessions: b.sessions.length, lastStartedAt };
}

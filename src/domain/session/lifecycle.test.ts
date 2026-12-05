import { describe, expect, it } from 'vitest';
import {
  elapsedMinutes,
  finishEndedAt,
  isStale,
  lastActivityAt,
  STALE_SESSION_MS,
} from './lifecycle';

const HOUR = 3_600_000;
const session = { startedAt: 1_000_000 };

describe('lastActivityAt', () => {
  it('is startedAt when there are no sets', () => {
    expect(lastActivityAt(session, [])).toBe(session.startedAt);
  });

  it('is the largest loggedAt, not the last one in the list', () => {
    expect(lastActivityAt(session, [{ loggedAt: 9_000_000 }, { loggedAt: 2_000_000 }])).toBe(
      9_000_000,
    );
  });
});

describe('isStale', () => {
  it('is 6 hours', () => {
    expect(STALE_SESSION_MS).toBe(6 * HOUR);
  });

  it('is false at exactly 6 h after the last activity and true 1 ms later', () => {
    const sets = [{ loggedAt: 5_000_000 }];
    expect(isStale(session, sets, 5_000_000 + STALE_SESSION_MS)).toBe(false);
    expect(isStale(session, sets, 5_000_000 + STALE_SESSION_MS + 1)).toBe(true);
  });

  it('counts from startedAt for a session with no sets', () => {
    expect(isStale(session, [], session.startedAt + STALE_SESSION_MS)).toBe(false);
    expect(isStale(session, [], session.startedAt + STALE_SESSION_MS + 1)).toBe(true);
  });
});

describe('finishEndedAt', () => {
  it('is null with no sets', () => {
    expect(finishEndedAt([])).toBeNull();
  });

  it('is the largest loggedAt', () => {
    expect(finishEndedAt([{ loggedAt: 30 }, { loggedAt: 10 }, { loggedAt: 20 }])).toBe(30);
  });
});

describe('elapsedMinutes', () => {
  const t = 1_700_000_000_000;

  it('rounds down to whole minutes', () => {
    expect(elapsedMinutes(t, t + 59_999)).toBe(0);
    expect(elapsedMinutes(t, t + 60_000)).toBe(1);
    expect(elapsedMinutes(t, t + 61 * 60_000 + 59_000)).toBe(61);
  });

  it('is never negative', () => {
    expect(elapsedMinutes(t + 5, t)).toBe(0);
  });
});

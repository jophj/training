import { afterEach, describe, expect, it } from 'vitest';
import { createDb, type Session, type TrainingDb } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { LABEL_MAX } from '../../domain/keys';
import { setSessionLabel } from './sessionLabel';

const opened: TrainingDb[] = [];

async function freshDb(): Promise<TrainingDb> {
  const database = createDb(`label-${Math.random().toString(36).slice(2)}`);
  opened.push(database);
  await database.open();
  return database;
}

afterEach(async () => {
  while (opened.length > 0) {
    await opened.pop()?.delete();
  }
});

function session(id: string, patch: Partial<Session> = {}): Session {
  return {
    id,
    label: 'Push',
    labelKey: 'push',
    status: 'finished',
    startedAt: 1000,
    endedAt: 2000,
    localDate: '2026-12-01',
    timezone: 'UTC',
    sourceTemplateId: null,
    baseSlots: null,
    baseTemplateUpdatedAt: null,
    durationSeconds: null,
    ...patch,
  };
}

function active(id: string, patch: Partial<Session> = {}): Session {
  return session(id, {
    label: '',
    labelKey: '',
    status: 'active',
    endedAt: null,
    startedAt: 5000,
    ...patch,
  });
}

describe('setSessionLabel', () => {
  it("adopts the casing of an earlier session: ' push ' becomes 'Push'", async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([session('old'), active('live')]);

    const outcome = await setSessionLabel(database, 'live', ' push ');

    expect(outcome).toEqual({ kind: 'labelled', label: 'Push' });
    expect(await database.sessions.get('live')).toMatchObject({ label: 'Push', labelKey: 'push' });
  });

  it('keeps the typed casing when no earlier session has the key', async () => {
    const database = await freshDb();
    await database.sessions.put(active('live'));

    const outcome = await setSessionLabel(database, 'live', 'Arms');

    expect(outcome).toEqual({ kind: 'labelled', label: 'Arms' });
    expect(await database.sessions.get('live')).toMatchObject({ label: 'Arms', labelKey: 'arms' });
  });

  it('clears the label with an empty value', async () => {
    const database = await freshDb();
    await database.sessions.put(active('live', { label: 'Push', labelKey: 'push' }));

    const outcome = await setSessionLabel(database, 'live', '  ');

    expect(outcome).toEqual({ kind: 'labelled', label: '' });
    expect(await database.sessions.get('live')).toMatchObject({ label: '', labelKey: '' });
  });

  it('returns unchanged and writes nothing for the stored value', async () => {
    const database = await freshDb();
    await database.sessions.put(active('live', { label: 'Push', labelKey: 'push' }));

    expect(await setSessionLabel(database, 'live', 'Push')).toEqual({ kind: 'unchanged' });
    expect(await database.sessions.get('live')).toMatchObject({ label: 'Push', labelKey: 'push' });
  });

  it('returns unchanged for an empty value on an unlabeled session', async () => {
    const database = await freshDb();
    await database.sessions.put(active('live'));

    expect(await setSessionLabel(database, 'live', '')).toEqual({ kind: 'unchanged' });
  });

  it('refuses a finished session and leaves the row unchanged', async () => {
    const database = await freshDb();
    await database.sessions.put(session('done'));

    expect(await setSessionLabel(database, 'done', 'Pull')).toEqual({ kind: 'not_active' });
    expect(await database.sessions.get('done')).toMatchObject({ label: 'Push', labelKey: 'push' });
  });

  it('returns not_found for an unknown id', async () => {
    const database = await freshDb();

    expect(await setSessionLabel(database, 'missing', 'Pull')).toEqual({ kind: 'not_found' });
  });

  it('cuts a long label to LABEL_MAX characters', async () => {
    const database = await freshDb();
    await database.sessions.put(active('live'));

    await setSessionLabel(database, 'live', 'x'.repeat(60));

    const stored = await database.sessions.get('live');
    expect(stored?.label).toBe('x'.repeat(LABEL_MAX));
    expect(stored?.labelKey).toBe('x'.repeat(LABEL_MAX));
  });

  it('never adopts the casing of an unlabeled session', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('blank', { label: '', labelKey: '' }),
      active('live', { label: 'Push', labelKey: 'push' }),
    ]);

    expect(await setSessionLabel(database, 'live', '')).toEqual({ kind: 'labelled', label: '' });
    expect(await database.sessions.get('live')).toMatchObject({ label: '', labelKey: '' });
  });
});

describe('recentLabels with unlabeled sessions', () => {
  it('skips unlabeled sessions', async () => {
    const database = await freshDb();
    await database.sessions.bulkPut([
      session('old', { startedAt: 1000 }),
      session('blank', { label: '', labelKey: '', startedAt: 2000 }),
    ]);

    expect(await recentLabels(database)).toEqual(['Push']);
  });
});

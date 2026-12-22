import { liveQuery } from 'dexie';
import { useCallback, useRef, useSyncExternalStore } from 'react';

// A small cache of live database reads. IndexedDB answers asynchronously, so a screen that starts
// its reads on mount cannot paint its content at once. A read can be started here before the screen
// opens, and the screen then has the answer on its first render.
//
// The rule that keeps preloading safe: an answer is only handed to a screen that opens while it is
// known to be current. Dexie runs a live query again in the same moment a write commits, before the
// write's promise resolves, and that is where an answer stops being current. So code that writes
// and then navigates never finds the old answer.

export const LOADING = 'loading' as const;
export const FAILED = 'error' as const;

/** One read. Two queries with the same key must read the same thing. */
export interface Query<T> {
  key: string;
  read: () => Promise<T>;
}

interface Entry {
  query: Query<unknown>;
  /** The last answer, or LOADING before the first. */
  result: unknown;
  /** False until the first answer and while a change is being read. */
  current: boolean;
  listeners: Set<() => void>;
  waiting: Set<() => void>;
  stop: () => void;
}

/** Answers kept for screens that are not open. The oldest go first. */
const MAX_IDLE = 16;

// In order of last use.
const entries = new Map<string, Entry>();
const discardListeners = new Set<() => void>();

function close(entry: Entry) {
  if (entries.get(entry.query.key) === entry) entries.delete(entry.query.key);
  entry.stop();
  for (const resolve of entry.waiting) resolve();
  entry.waiting.clear();
}

function open(query: Query<unknown>): Entry {
  const entry: Entry = {
    query,
    result: LOADING,
    current: false,
    listeners: new Set(),
    waiting: new Set(),
    stop: () => {},
  };
  const subscription = liveQuery(async () => {
    if (entry.result !== LOADING && entry.listeners.size === 0) {
      // The data changed and no screen shows it: forget the answer instead of reading again now,
      // which could be in the middle of logging a set.
      close(entry);
      for (const listener of discardListeners) listener();
      return LOADING;
    }
    entry.current = false;
    try {
      return await query.read();
    } catch {
      // Caught here: a throwing querier ends the live query, and the app has no error boundary.
      return FAILED;
    }
  }).subscribe((result) => {
    if (result === FAILED && entry.listeners.size === 0) {
      // A failed preload is not an answer: the screen reads again when it opens.
      close(entry);
      return;
    }
    entry.result = result;
    entry.current = true;
    for (const resolve of entry.waiting) resolve();
    entry.waiting.clear();
    for (const listener of entry.listeners) listener();
  });
  entry.stop = () => subscription.unsubscribe();
  entries.set(query.key, entry);
  return entry;
}

/** The entry of a query, opened when there is none, and marked as just used. */
function use(query: Query<unknown>): Entry {
  const entry = entries.get(query.key);
  if (entry === undefined) return open(query);
  entries.delete(query.key);
  entries.set(query.key, entry);
  return entry;
}

function prune() {
  const idle = [...entries.values()].filter((entry) => entry.listeners.size === 0);
  for (const entry of idle.slice(0, Math.max(0, idle.length - MAX_IDLE))) close(entry);
}

function subscribe(query: Query<unknown>, listener: () => void): () => void {
  const entry = use(query);
  entry.listeners.add(listener);
  return () => {
    entry.listeners.delete(listener);
    prune();
  };
}

/** Starts a read before its screen opens. Resolves once it has answered, failed or been dropped. */
export function preload<T>(query: Query<T>): Promise<void> {
  const entry = use(query);
  prune();
  if (entry.current) return Promise.resolve();
  return new Promise((resolve) => entry.waiting.add(resolve));
}

/** The current answer, or LOADING when there is none. */
export function peek<T>(query: Query<T>): T | typeof LOADING | typeof FAILED {
  const entry = entries.get(query.key);
  return (entry?.current ? entry.result : LOADING) as T | typeof LOADING | typeof FAILED;
}

/** Calls the listener when a preloaded answer is dropped because its data changed. */
export function onDiscard(listener: () => void): () => void {
  discardListeners.add(listener);
  return () => discardListeners.delete(listener);
}

/** Forgets every answer no screen is showing. */
export function dropIdle(): void {
  for (const entry of [...entries.values()]) {
    if (entry.listeners.size === 0) close(entry);
  }
}

/**
 * The live answer of a query: on the first render when it was preloaded, else LOADING until it is
 * read. Once something is shown it stays until the next answer, also when the key changes, so a
 * list never blanks while it reloads. FAILED when the read fails.
 */
export function useLiveData<T>(query: Query<T>): T | typeof LOADING | typeof FAILED {
  const { key, read } = query;
  const shown = useRef<T | typeof LOADING | typeof FAILED>(LOADING);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the read, which is a new closure on every render
  const listen = useCallback((listener: () => void) => subscribe({ key, read }, listener), [key]);
  const answer = useSyncExternalStore(listen, () => peek(query));
  if (answer !== LOADING) shown.current = answer;
  return shown.current;
}

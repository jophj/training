/**
 * What one hardware Back press does (PLAT-03):
 * - 'closed': an open sheet or dialog registered a close handler and it ran
 * - 'minimize': move the app to the background (never ends or discards a session)
 * - 'history-back': step back in the browser history
 * - 'replace-fallback': a full-screen route opened with no history to go back to (a fresh launch
 *   onto a deep link) goes to its list, replacing the route, instead of closing the app
 * - 'replace-train': the just-finished recap (D-13) goes to Train, replacing the route; it never
 *   steps back to the live session's old entry or opens the History list
 */
export type BackAction =
  | 'closed'
  | 'minimize'
  | 'history-back'
  | 'replace-fallback'
  | 'replace-train';

interface Entry {
  close: () => void;
}

// Module-level stack: the most recently opened sheet or dialog is last and closes first.
const stack: Entry[] = [];

/** Registers a close handler for an open sheet or dialog. The returned function removes it. */
export function pushBackHandler(close: () => void): () => void {
  const entry: Entry = { close };
  stack.push(entry);
  return () => {
    const index = stack.indexOf(entry);
    if (index >= 0) stack.splice(index, 1);
  };
}

/**
 * Where Back lands from a full-screen route when history has nowhere to go (D-06): a fixed prefix
 * table, never an arbitrary path. The history detail returns to the history list, the workout
 * editor routes to the saved list, an exercise's history page returns to Stats (its other entry
 * point is the History detail, which Back reaches through history), a screen under Settings
 * returns to Settings. Every other path has no fallback.
 */
export function backFallback(path: string): string | null {
  if (/^\/history\/[^/]+$/.test(path)) return '/history';
  if (/^\/workouts\/[^/]+$/.test(path)) return '/workouts';
  if (/^\/exercises\/[^/]+$/.test(path)) return '/stats';
  if (/^\/settings\/[^/]+$/.test(path)) return '/settings';
  return null;
}

/**
 * The single decision for a Back press. A registered handler wins; /session is never left by Back
 * (it minimises instead, so the session stays active); the just-finished recap (a history detail
 * entry flagged by `recapAfterFinish`) goes to Train; every other route goes back in history, or
 * (with none) to its fallback list when it has one, else minimises.
 */
export function dispatchBack(ctx: {
  path: string;
  canGoBack: boolean;
  recapAfterFinish?: boolean;
}): BackAction {
  const top = stack.pop();
  if (top) {
    top.close();
    return 'closed';
  }
  if (ctx.path === '/session') return 'minimize';
  if (ctx.recapAfterFinish === true && /^\/history\/[^/]+$/.test(ctx.path)) return 'replace-train';
  if (ctx.canGoBack) return 'history-back';
  return backFallback(ctx.path) === null ? 'minimize' : 'replace-fallback';
}

/**
 * Installs the one native backButton listener. Resolves to a remover; on the web there is no
 * hardware Back and nothing is installed. `replaceTo` replaces the current route (no new history
 * entry) for the 'replace-fallback' and 'replace-train' actions. `getRecapAfterFinish` is read at
 * press time; the 'replace-train' target is the fixed root, never read from state or the URL.
 */
export async function installBackButton(
  getPath: () => string,
  replaceTo: (path: string) => void,
  getRecapAfterFinish: () => boolean = () => false,
): Promise<() => void> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return () => {};

    const { App } = await import('@capacitor/app');
    const handle = await App.addListener('backButton', ({ canGoBack }) => {
      const path = getPath();
      const action = dispatchBack({ path, canGoBack, recapAfterFinish: getRecapAfterFinish() });
      if (action === 'minimize') {
        void App.minimizeApp().catch(logError);
      } else if (action === 'history-back') {
        window.history.back();
      } else if (action === 'replace-fallback') {
        const fallback = backFallback(path);
        if (fallback !== null) replaceTo(fallback);
      } else if (action === 'replace-train') {
        replaceTo('/');
      }
    });
    return () => {
      void handle.remove().catch(logError);
    };
  } catch (error) {
    logError(error);
    return () => {};
  }
}

function logError(error: unknown): void {
  console.error('Back button handling failed:', error instanceof Error ? error.name : 'Error');
}

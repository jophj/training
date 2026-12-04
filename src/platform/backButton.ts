/**
 * What one hardware Back press does (PLAT-03):
 * - 'closed': an open sheet or dialog registered a close handler and it ran
 * - 'minimize': move the app to the background (never ends or discards a session)
 * - 'history-back': step back in the browser history
 */
export type BackAction = 'closed' | 'minimize' | 'history-back';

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
 * The single decision for a Back press. A registered handler wins; /session is never left by Back
 * (it minimises instead, so the session stays active); every other route goes back in history, or
 * minimises when there is none.
 */
export function dispatchBack(ctx: { path: string; canGoBack: boolean }): BackAction {
  const top = stack.pop();
  if (top) {
    top.close();
    return 'closed';
  }
  if (ctx.path === '/session') return 'minimize';
  return ctx.canGoBack ? 'history-back' : 'minimize';
}

/**
 * Installs the one native backButton listener. Resolves to a remover; on the web there is no
 * hardware Back and nothing is installed.
 */
export async function installBackButton(getPath: () => string): Promise<() => void> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return () => {};

    const { App } = await import('@capacitor/app');
    const handle = await App.addListener('backButton', ({ canGoBack }) => {
      const action = dispatchBack({ path: getPath(), canGoBack });
      if (action === 'minimize') {
        void App.minimizeApp().catch(logError);
      } else if (action === 'history-back') {
        window.history.back();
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

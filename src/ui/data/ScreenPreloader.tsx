import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { dropIdle, onDiscard, preload } from './liveData';
import { PRELOADED_SCREENS, queriesFor } from './queries';

/** Long enough for a burst of writes (a logged set, an import) to end before reading again. */
const SETTLE_MS = 250;

function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 1_000 });
    else setTimeout(resolve, 50);
  });
}

async function preloadScreen(path: string): Promise<void> {
  await Promise.all(queriesFor(path).map(preload));
}

/** The screen on display first, then the others one at a time while the app is idle. */
async function preloadFrom(path: string, cancelled: () => boolean): Promise<void> {
  await preloadScreen(path);
  for (const screen of PRELOADED_SCREENS) {
    if (screen === path) continue;
    await whenIdle();
    if (cancelled()) return;
    await preloadScreen(screen);
  }
}

/** The app route a link leads to, or null when the target is not inside an app link. */
function linkedRoute(target: EventTarget | null): string | null {
  const link = target instanceof Element ? target.closest('a') : null;
  const href = link?.getAttribute('href') ?? '';
  if (!href.startsWith('#/')) return null;
  try {
    // As wouter reads the location, so the route parameters match the ones the screen gets.
    return decodeURI(href.slice(1));
  } catch {
    return null;
  }
}

/**
 * Reads the data of the screens before they are opened, so they appear complete. Mounted once in
 * App; renders nothing. An answer dropped because its data changed is read again when the app is
 * idle. Any other linked screen, such as a past session, is read when its link is pressed: there
 * are too many to have ready, and the press comes some time before the click that opens it.
 */
export function ScreenPreloader() {
  const [path] = useLocation();

  useEffect(() => {
    let run = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      run += 1;
      const mine = run;
      void preloadFrom(path, () => mine !== run);
    };
    start();
    const stopListening = onDiscard(() => {
      clearTimeout(timer);
      timer = setTimeout(start, SETTLE_MS);
    });
    return () => {
      run += 1;
      clearTimeout(timer);
      stopListening();
    };
  }, [path]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const route = linkedRoute(event.target);
      if (route !== null) void preloadScreen(route);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      dropIdle();
    };
  }, []);

  return null;
}

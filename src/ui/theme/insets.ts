/**
 * Shared safe-area insets (PLAT-03). The top inset never drops below 24px, so a WebView that
 * reports no inset still clears the status bar. Use as Chakra style-prop values: `pt={insetTop}`,
 * `pb={insetBottom}`, `h={`calc(64px + ${insetBottom})`}`.
 *
 * While the update prompt shows, App sets `--app-inset-top` to the space it takes, so every screen
 * starts below it.
 */
export const insetTop = 'var(--app-inset-top, max(env(safe-area-inset-top, 0px), 24px))';
/** The top edge of the update prompt. */
export const promptTop = 'max(env(safe-area-inset-top, 0px), 8px)';
export const insetBottom = 'env(safe-area-inset-bottom, 0px)';

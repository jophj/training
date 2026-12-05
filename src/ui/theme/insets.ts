/**
 * Shared safe-area insets (PLAT-03). The top inset never drops below 24px, so a WebView that
 * reports no inset still clears the status bar. Use as Chakra style-prop values: `pt={insetTop}`,
 * `pb={insetBottom}`, `h={`calc(64px + ${insetBottom})`}`.
 */
export const insetTop = 'max(env(safe-area-inset-top, 0px), 24px)';
export const insetBottom = 'env(safe-area-inset-bottom, 0px)';

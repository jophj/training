/**
 * Maximum width of the app column. Phones in portrait are at most 480 CSS px wide, so there the
 * column equals the viewport and the layout is unchanged. Wider viewports (desktop windows, and
 * also tablets or a phone in landscape) get a centered column of this width. 480px matches
 * Chakra's `sm` breakpoint. The shell column, the bottom-sheet recipe and the update prompt all
 * read this constant.
 */
export const appColumnMaxW = '480px';

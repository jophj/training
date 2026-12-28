/**
 * Style props for the button rows at the end of sheets and dialogs. The row wraps: a button never
 * gets narrower than its text, so on a small screen or with enlarged text the buttons take a line
 * each instead of cutting their labels, and a label wider than the whole row breaks into lines.
 * Where both fit (390px and default text) they share one line.
 */
const action = {
  h: 'auto',
  minH: '14',
  // The text's own width, or the whole row when the text is wider than that.
  minW: 'fit-content',
  py: '2',
  whiteSpace: 'normal',
  lineHeight: '1.25',
} as const;

export const actionRow = { gap: '2', wrap: 'wrap' } as const;

/** Sheets: the closing button keeps its own width next to the primary, and fills a line alone. */
export const sheetCloseAction = { ...action, flex: '1 1 auto', px: '6' } as const;
export const sheetPrimaryAction = { ...action, flex: '1000 1 0' } as const;

/** Dialogs: two equal buttons. */
export const dialogAction = { ...action, flex: '1 1 0' } as const;

/**
 * Screen headers with a title and buttons: the buttons stay on the title's line while the title
 * keeps this much room, else they take a line of their own (enlarged text).
 */
export const headerTitleMinW = '64px';
export const headerActions = {
  align: 'center',
  justify: 'flex-end',
  gap: '2',
  ml: 'auto',
} as const;
export const headerButton = {
  h: 'auto',
  minH: '12',
  py: '1',
  flexShrink: '1',
  whiteSpace: 'normal',
} as const;

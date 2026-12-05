// Bodyweight copy (03-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise, no
// exclamation marks, no targets. kg only.

const entryDateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** A bodyweight entry date as "3 Dec", with the year appended when it is not the year of `now`. */
export function formatEntryDate(ms: number, now: number = Date.now()): string {
  const text = entryDateFormat.format(ms);
  const year = new Date(ms).getFullYear();
  return year === new Date(now).getFullYear() ? text : `${text} ${year}`;
}

export const bodyweightCopy = {
  section: 'Bodyweight',
  latest: 'Latest',
  /** The Latest value: kg text and date text already formatted. */
  latestValue: (kg: string, date: string) => `${kg} kg · ${date}`,
  notSet: 'Not set',
  update: 'Update',
  enter: 'Enter',
  updateLabel: 'Update bodyweight',
  enterLabel: 'Enter bodyweight',
  recent: 'Recent entries',
  empty: 'No bodyweight entries.',
  entryKg: (kg: string) => `${kg} kg`,
  deleteLabel: (kg: string, date: string) => `Delete ${kg} kg entry from ${date}`,
  sheet: {
    title: 'Bodyweight',
    field: 'Bodyweight, kg',
    helper: 'Dated today. A second entry today replaces the first.',
    close: 'Close without saving',
    save: 'Save bodyweight',
    invalid: 'Enter a weight between 30 and 300 kg.',
    failed: 'Bodyweight not saved. Try again.',
  },
  deleteDialog: {
    title: 'Delete bodyweight entry?',
    body: (kg: string, date: string) =>
      `${kg} kg from ${date}. Bodyweight volume is recalculated without it. This cannot be undone.`,
    keep: 'Keep entry',
    confirm: 'Delete entry',
    failed: 'Bodyweight entry not deleted. Try again.',
  },
  card: {
    line: (kg: string, date: string) => `Bodyweight ${kg} kg · ${date}`,
    notSet: 'Bodyweight not set',
  },
} as const;

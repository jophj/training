// Bodyweight copy (03-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise, no
// exclamation marks, no targets. kg only.

export const bodyweightCopy = {
  section: 'Bodyweight',
  field: 'Bodyweight, kg',
  /** The input placeholder. */
  notSet: 'Not set',
  helper: 'Used for the volume and e1RM of bodyweight exercises.',
  save: 'Save',
  saveLabel: 'Save bodyweight',
  invalid: 'Enter a weight between 30 and 300 kg.',
  failed: 'Bodyweight not saved. Try again.',
  card: {
    line: (kg: string) => `Bodyweight ${kg} kg`,
    notSet: 'Bodyweight not set. Enter it in Settings.',
  },
} as const;
